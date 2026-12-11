#pragma once

namespace LinuxWindowState
{
    // Sends EWMH _NET_WM_STATE ClientMessages on Linux X11/XWayland so window managers
    // (GNOME Mutter, KWin, Xfwm4, etc.) actually enter/leave fullscreen and clear maximized state.
    // JUCE 9's XWindowSystem::setBounds() has a bug where peer->fullScreen is cleared before
    // checking `if (peer->isFullScreen() && ! isFullScreen)`, so _NET_WM_STATE_FULLSCREEN is never
    // removed on Linux and Mutter ignores subsequent XMoveResizeWindow calls.
    bool setFullscreen (void* nativeWindowHandle, bool enable);

    // Reads the real X11 _NET_WM_STATE property on the window and returns true if
    // _NET_WM_STATE_FULLSCREEN is currently set by the window manager.
    bool isFullscreen (void* nativeWindowHandle);

    // Directly invokes XMoveResizeWindow + XSync on the X11 server, bypassing JUCE's cached
    // physicalBounds early-return when the WM previously ignored a ConfigureRequest.
    bool forceMoveResize (void* nativeWindowHandle, int x, int y, int width, int height);

    // Queries the real server-side X11 window position (root-relative) and size.
    bool getActualBounds (void* nativeWindowHandle, int& x, int& y, int& width, int& height);

    // Sets X11 NorthWestGravity and a matching dark window background pixel so enlarging the window
    // keeps existing pixels anchored top-left and never flashes white/uninitialized strips before repaint.
    bool configureSmoothResize (void* nativeWindowHandle, unsigned int rgbHex);

    // Hands window dragging directly to the X11 / Wayland (XWayland) compositor via EWMH _NET_WM_MOVERESIZE
    // so dragging runs at full native display refresh rate (60/120/144+ Hz) with native OS edge-snapping.
    bool beginNativeMove (void* nativeWindowHandle, int rootX, int rootY);
}
