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

        X11Api()
        {
            lib = dlopen ("libX11.so.6", RTLD_LAZY | RTLD_LOCAL);
            if (lib == nullptr)
                lib = dlopen ("libX11.so", RTLD_LAZY | RTLD_LOCAL);
            if (lib == nullptr)
                return;
            load (openDisplay,          "XOpenDisplay");
            load (closeDisplay,         "XCloseDisplay");
            load (internAtom,           "XInternAtom");
            load (defaultRootWindow,    "XDefaultRootWindow");
            load (sendEvent,            "XSendEvent");
            load (getWindowProperty,    "XGetWindowProperty");
            load (xFree,                "XFree");
            load (moveResizeWindow,     "XMoveResizeWindow");
            load (getGeometry,          "XGetGeometry");
            load (translateCoordinates, "XTranslateCoordinates");
            load (sync,                 "XSync");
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

    struct ScopedDisplay
    {
        Display* dpy = nullptr;
        ScopedDisplay()
        {
            if (x11().valid())
                dpy = x11().openDisplay (nullptr);
        }
        ~ScopedDisplay()
        {
            if (dpy != nullptr)
                x11().closeDisplay (dpy);
        }
        ScopedDisplay (const ScopedDisplay&) = delete;
        ScopedDisplay& operator= (const ScopedDisplay&) = delete;
    };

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
        ScopedDisplay sd;
        if (sd.dpy == nullptr)
            return false;

        const Window root = x11().defaultRootWindow (sd.dpy);
        const Atom wmState    = x11().internAtom (sd.dpy, "_NET_WM_STATE", False);
        const Atom fullscreen = x11().internAtom (sd.dpy, "_NET_WM_STATE_FULLSCREEN", False);
        if (wmState == None || fullscreen == None)
            return false;

        if (enable)
        {
            sendWmState (sd.dpy, root, win, wmState, 1 /* ADD */, fullscreen, None);
        }
        else
        {
            // Explicitly remove BOTH fullscreen and maximized states so GNOME Mutter / KWin / XWayland
            // releases the window geometry lock and accepts subsequent XMoveResizeWindow requests.
            sendWmState (sd.dpy, root, win, wmState, 0 /* REMOVE */, fullscreen, None);
            const Atom maxH = x11().internAtom (sd.dpy, "_NET_WM_STATE_MAXIMIZED_HORZ", False);
            const Atom maxV = x11().internAtom (sd.dpy, "_NET_WM_STATE_MAXIMIZED_VERT", False);
            if (maxH != None || maxV != None)
                sendWmState (sd.dpy, root, win, wmState, 0 /* REMOVE */, maxH != None ? maxH : maxV, maxH != None ? maxV : None);
        }
        x11().sync (sd.dpy, False);
        return true;
    }

    bool isFullscreen (void* nativeWindowHandle)
    {
        const Window win = toWindow (nativeWindowHandle);
        if (win == 0)
            return false;
        ScopedDisplay sd;
        if (sd.dpy == nullptr)
            return false;

        const Atom wmState    = x11().internAtom (sd.dpy, "_NET_WM_STATE", True);
        const Atom fullscreen = x11().internAtom (sd.dpy, "_NET_WM_STATE_FULLSCREEN", True);
        if (wmState == None || fullscreen == None)
            return false;

        Atom actualType = None;
        int actualFormat = 0;
        unsigned long numItems = 0;
        unsigned long bytesAfter = 0;
        unsigned char* data = nullptr;
        if (x11().getWindowProperty (sd.dpy, win, wmState, 0, 64, False, XA_ATOM,
                                     &actualType, &actualFormat, &numItems, &bytesAfter, &data) != Success
            || data == nullptr)
            return false;

        bool found = false;
        if (actualFormat == 32)
        {
            const auto* atoms = reinterpret_cast<const Atom*> (data);
            for (unsigned long i = 0; i < numItems; ++i)
            {
                if (atoms[i] == fullscreen)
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
        ScopedDisplay sd;
        if (sd.dpy == nullptr)
            return false;

        x11().moveResizeWindow (sd.dpy, win, x, y,
                                static_cast<unsigned int> (width),
                                static_cast<unsigned int> (height));
        x11().sync (sd.dpy, False);
        return true;
    }

    bool getActualBounds (void* nativeWindowHandle, int& x, int& y, int& width, int& height)
    {
        const Window win = toWindow (nativeWindowHandle);
        if (win == 0)
            return false;
        ScopedDisplay sd;
        if (sd.dpy == nullptr)
            return false;

        Window root = None;
        int relX = 0, relY = 0;
        unsigned int w = 0, h = 0, border = 0, depth = 0;
        if (! x11().getGeometry (sd.dpy, win, &root, &relX, &relY, &w, &h, &border, &depth))
            return false;

        int rootX = relX, rootY = relY;
        Window child = None;
        x11().translateCoordinates (sd.dpy, win, root, 0, 0, &rootX, &rootY, &child);
        x = rootX;
        y = rootY;
        width = static_cast<int> (w);
        height = static_cast<int> (h);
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
}
#endif
