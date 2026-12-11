#include "LinuxWindowState.h"

#if defined(__linux__)
#include <X11/Xatom.h>
#include <X11/Xlib.h>
#include <cstdint>
#include <cstring>
#include <dlfcn.h>

namespace
{
    struct X11Api
    {
        void* lib = nullptr;
        Display* (*openDisplay) (const char*) = nullptr;
        int (*closeDisplay) (Display*) = nullptr;
        Atom (*internAtom) (Display*, const char*, Bool) = nullptr;
        Window (*defaultRootWindow) (Display*) = nullptr;
        Status (*sendEvent) (Display*, Window, Bool, long, XEvent*) = nullptr;
        int (*getWindowProperty) (Display*, Window, Atom, long, long, Bool, Atom, Atom*, int*, unsigned long*, unsigned long*, unsigned char**) = nullptr;
        int (*xFree) (void*) = nullptr;
        int (*moveResizeWindow) (Display*, Window, int, int, unsigned int, unsigned int) = nullptr;
        Status (*getGeometry) (Display*, Drawable, Window*, int*, int*, unsigned int*, unsigned int*, unsigned int*, unsigned int*) = nullptr;
        Bool (*translateCoordinates) (Display*, Window, Window, int, int, int*, int*, Window*) = nullptr;
        int (*sync) (Display*, Bool) = nullptr;
        int (*flush) (Display*) = nullptr;
        Status (*getWindowAttributes) (Display*, Window, XWindowAttributes*) = nullptr;
        Status (*allocColor) (Display*, Colormap, XColor*) = nullptr;
        int (*changeWindowAttributes) (Display*, Window, unsigned long, XSetWindowAttributes*) = nullptr;
        int (*ungrabPointer) (Display*, Time) = nullptr;

        X11Api()
        {
            lib = dlopen ("libX11.so.6", RTLD_LAZY | RTLD_LOCAL);
            if (lib == nullptr)
                lib = dlopen ("libX11.so", RTLD_LAZY | RTLD_LOCAL);
            if (lib == nullptr)
                return;
            load (openDisplay,            "XOpenDisplay");
            load (closeDisplay,           "XCloseDisplay");
            load (internAtom,             "XInternAtom");
            load (defaultRootWindow,      "XDefaultRootWindow");
            load (sendEvent,              "XSendEvent");
            load (getWindowProperty,      "XGetWindowProperty");
            load (xFree,                  "XFree");
            load (moveResizeWindow,       "XMoveResizeWindow");
            load (getGeometry,            "XGetGeometry");
            load (translateCoordinates,   "XTranslateCoordinates");
            load (sync,                   "XSync");
            load (flush,                  "XFlush");
            load (getWindowAttributes,    "XGetWindowAttributes");
            load (allocColor,             "XAllocColor");
            load (changeWindowAttributes, "XChangeWindowAttributes");
            load (ungrabPointer,          "XUngrabPointer");
        }

        template <typename Fn>
        void load (Fn& out, const char* name)
        {
            out = reinterpret_cast<Fn> (dlsym (lib, name));
        }

        bool valid() const noexcept
        {
            return openDisplay && closeDisplay && internAtom && defaultRootWindow
                && sendEvent && getWindowProperty && xFree && moveResizeWindow
                && getGeometry && translateCoordinates && sync;
        }
    };

    const X11Api& x11()
    {
        static const X11Api api;
        return api;
    }

    // Reusable UI-thread X11 display connection + interned EWMH atoms so window state operations
    // never pay XOpenDisplay/XCloseDisplay socket handshake overhead repeatedly.
    struct SharedDisplay
    {
        Display* dpy = nullptr;
        Atom wmState = None;
        Atom fullscreen = None;
        Atom maxH = None;
        Atom maxV = None;
        Atom wmMoveResize = None;

        Display* ensure()
        {
            if (dpy != nullptr)
                return dpy;
            if (! x11().valid())
                return nullptr;
            dpy = x11().openDisplay (nullptr);
            if (dpy != nullptr)
            {
                wmState      = x11().internAtom (dpy, "_NET_WM_STATE", False);
                fullscreen   = x11().internAtom (dpy, "_NET_WM_STATE_FULLSCREEN", False);
                maxH         = x11().internAtom (dpy, "_NET_WM_STATE_MAXIMIZED_HORZ", False);
                maxV         = x11().internAtom (dpy, "_NET_WM_STATE_MAXIMIZED_VERT", False);
                wmMoveResize = x11().internAtom (dpy, "_NET_WM_MOVERESIZE", False);
            }
            return dpy;
        }

        ~SharedDisplay()
        {
            if (dpy != nullptr && x11().closeDisplay != nullptr)
            {
                x11().closeDisplay (dpy);
                dpy = nullptr;
            }
        }
    };

    SharedDisplay& sharedDisplay()
    {
        static SharedDisplay sd;
        return sd;
    }

    Window toWindow (void* handle) noexcept
    {
        return static_cast<Window> (reinterpret_cast<std::uintptr_t> (handle));
    }

    void sendWmState (Display* dpy, Window root, Window win, Atom wmState, long action, Atom prop1, Atom prop2)
    {
        if (wmState == None || prop1 == None)
            return;
        XEvent ev;
        std::memset (&ev, 0, sizeof (ev));
        ev.xclient.type = ClientMessage;
        ev.xclient.serial = 0;
        ev.xclient.send_event = True;
        ev.xclient.display = dpy;
        ev.xclient.window = win;
        ev.xclient.message_type = wmState;
        ev.xclient.format = 32;
        ev.xclient.data.l[0] = action; // 0 = _NET_WM_STATE_REMOVE, 1 = _NET_WM_STATE_ADD
        ev.xclient.data.l[1] = static_cast<long> (prop1);
        ev.xclient.data.l[2] = static_cast<long> (prop2);
        ev.xclient.data.l[3] = 1;      // source indication: normal application
        ev.xclient.data.l[4] = 0;
        x11().sendEvent (dpy, root, False, SubstructureRedirectMask | SubstructureNotifyMask, &ev);
    }
}

namespace LinuxWindowState
{
    bool setFullscreen (void* nativeWindowHandle, bool enable)
    {
        const Window win = toWindow (nativeWindowHandle);
        if (win == 0)
            return false;
        auto& sd = sharedDisplay();
        Display* dpy = sd.ensure();
        if (dpy == nullptr || sd.wmState == None || sd.fullscreen == None)
            return false;

        const Window root = x11().defaultRootWindow (dpy);
        if (enable)
        {
            sendWmState (dpy, root, win, sd.wmState, 1 /* ADD */, sd.fullscreen, None);
        }
        else
        {
            // Explicitly remove BOTH fullscreen and maximized states so GNOME Mutter / KWin / XWayland
            // releases the window geometry lock and accepts subsequent XMoveResizeWindow requests.
            sendWmState (dpy, root, win, sd.wmState, 0 /* REMOVE */, sd.fullscreen, None);
            if (sd.maxH != None || sd.maxV != None)
                sendWmState (dpy, root, win, sd.wmState, 0 /* REMOVE */,
                             sd.maxH != None ? sd.maxH : sd.maxV,
                             sd.maxH != None ? sd.maxV : None);
        }
        x11().sync (dpy, False);
        return true;
    }

    bool isFullscreen (void* nativeWindowHandle)
    {
        const Window win = toWindow (nativeWindowHandle);
        if (win == 0)
            return false;
        auto& sd = sharedDisplay();
        Display* dpy = sd.ensure();
        if (dpy == nullptr || sd.wmState == None || sd.fullscreen == None)
            return false;

        Atom actualType = None;
        int actualFormat = 0;
        unsigned long numItems = 0;
        unsigned long bytesAfter = 0;
        unsigned char* data = nullptr;
        if (x11().getWindowProperty (dpy, win, sd.wmState, 0, 64, False, XA_ATOM,
                                     &actualType, &actualFormat, &numItems, &bytesAfter, &data) != Success
            || data == nullptr)
            return false;

        bool found = false;
        if (actualFormat == 32)
        {
            const auto* atoms = reinterpret_cast<const Atom*> (data);
            for (unsigned long i = 0; i < numItems; ++i)
            {
                if (atoms[i] == sd.fullscreen)
                {
                    found = true;
                    break;
                }
            }
        }
        x11().xFree (data);
        return found;
    }

    bool forceMoveResize (void* nativeWindowHandle, int x, int y, int width, int height)
    {
        const Window win = toWindow (nativeWindowHandle);
        if (win == 0 || width <= 0 || height <= 0)
            return false;
        Display* dpy = sharedDisplay().ensure();
        if (dpy == nullptr)
            return false;

        x11().moveResizeWindow (dpy, win, x, y,
                                static_cast<unsigned int> (width),
                                static_cast<unsigned int> (height));
        x11().sync (dpy, False);
        return true;
    }

    bool getActualBounds (void* nativeWindowHandle, int& x, int& y, int& width, int& height)
    {
        const Window win = toWindow (nativeWindowHandle);
        if (win == 0)
            return false;
        Display* dpy = sharedDisplay().ensure();
        if (dpy == nullptr)
            return false;

        Window root = None;
        int relX = 0, relY = 0;
        unsigned int w = 0, h = 0, border = 0, depth = 0;
        if (! x11().getGeometry (dpy, win, &root, &relX, &relY, &w, &h, &border, &depth))
            return false;

        int rootX = relX, rootY = relY;
        Window child = None;
        x11().translateCoordinates (dpy, win, root, 0, 0, &rootX, &rootY, &child);
        x = rootX;
        y = rootY;
        width = static_cast<int> (w);
        height = static_cast<int> (h);
        return true;
    }

    bool configureSmoothResize (void* nativeWindowHandle, unsigned int rgbHex)
    {
        const Window win = toWindow (nativeWindowHandle);
        if (win == 0)
            return false;
        if (! x11().changeWindowAttributes || ! x11().getWindowAttributes || ! x11().allocColor)
            return false;
        Display* dpy = sharedDisplay().ensure();
        if (dpy == nullptr)
            return false;

        XSetWindowAttributes attrs;
        std::memset (&attrs, 0, sizeof (attrs));
        unsigned long mask = CWBitGravity;
        attrs.bit_gravity = NorthWestGravity;

        XWindowAttributes wa;
        std::memset (&wa, 0, sizeof (wa));
        if (x11().getWindowAttributes (dpy, win, &wa) && wa.colormap != None)
        {
            XColor col;
            std::memset (&col, 0, sizeof (col));
            col.red   = static_cast<unsigned short> (((rgbHex >> 16) & 0xffu) * 257u);
            col.green = static_cast<unsigned short> (((rgbHex >> 8)  & 0xffu) * 257u);
            col.blue  = static_cast<unsigned short> ((rgbHex & 0xffu) * 257u);
            col.flags = DoRed | DoGreen | DoBlue;
            if (x11().allocColor (dpy, wa.colormap, &col) != 0)
            {
                attrs.background_pixel = col.pixel;
                mask |= CWBackPixel;
            }
        }

        x11().changeWindowAttributes (dpy, win, mask, &attrs);
        if (x11().flush != nullptr)
            x11().flush (dpy);
        else
            x11().sync (dpy, False);
        return true;
    }

    bool beginNativeMove (void* nativeWindowHandle, int rootX, int rootY)
    {
        const Window win = toWindow (nativeWindowHandle);
        if (win == 0)
            return false;
        auto& sd = sharedDisplay();
        Display* dpy = sd.ensure();
        if (dpy == nullptr || sd.wmMoveResize == None)
            return false;
        if (x11().ungrabPointer != nullptr)
            x11().ungrabPointer (dpy, CurrentTime);

        const Window root = x11().defaultRootWindow (dpy);
        XEvent ev;
        std::memset (&ev, 0, sizeof (ev));
        ev.xclient.type = ClientMessage;
        ev.xclient.window = win;
        ev.xclient.message_type = sd.wmMoveResize;
        ev.xclient.format = 32;
        ev.xclient.data.l[0] = static_cast<long> (rootX);
        ev.xclient.data.l[1] = static_cast<long> (rootY);
        ev.xclient.data.l[2] = 8; // _NET_WM_MOVERESIZE_MOVE
        ev.xclient.data.l[3] = 1; // Button1
        ev.xclient.data.l[4] = 1; // source indication: normal application
        x11().sendEvent (dpy, root, False, SubstructureRedirectMask | SubstructureNotifyMask, &ev);
        if (x11().flush != nullptr)
            x11().flush (dpy);
        else
            x11().sync (dpy, False);
        return true;
    }
}
#else
namespace LinuxWindowState
{
    bool setFullscreen (void*, bool) { return false; }
    bool isFullscreen (void*) { return false; }
    bool forceMoveResize (void*, int, int, int, int) { return false; }
    bool getActualBounds (void*, int&, int&, int&, int&) { return false; }
    bool configureSmoothResize (void*, unsigned int) { return false; }
    bool beginNativeMove (void*, int, int) { return false; }
}
#endif
