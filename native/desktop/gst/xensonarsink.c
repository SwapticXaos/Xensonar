/* DESKTOP-LAT-02: low-latency audio output for the web view on Linux.
   SPDX-License-Identifier: LGPL-2.1-or-later (this file only, so it can be loaded by any GStreamer)

   WebKitGTK plays Web Audio through GStreamer's autoaudiosink, which picks the highest-ranked audio sink. GStreamer's
   audio sinks buffer 200 ms by default, which made the desktop shell sound late (~160 ms measured with pulsesink).
   This plugin registers "xensonarsink" with a rank above the system sinks: a bin around pulsesink (PipeWire and
   PulseAudio both serve it), falling back to pipewiresink / alsasink, with a small buffer:
     XEN_WEBAUDIO_BUFFER_MS (default 30) and XEN_WEBAUDIO_PERIOD_MS (default 10), set by the shell before the web view
     starts (the web process inherits them).
   It is only on GStreamer's plugin path inside XenSonar (GST_PLUGIN_PATH set by the shell); nothing system-wide. */
#define PACKAGE "xensonar"
#include <gst/gst.h>
#include <stdlib.h>

typedef struct { GstBin parent; GstElement *inner; } XenSink;
typedef struct { GstBinClass parent_class; } XenSinkClass;

GType xen_sink_get_type (void);
G_DEFINE_TYPE (XenSink, xen_sink, GST_TYPE_BIN)

static GstStaticPadTemplate sink_template = GST_STATIC_PAD_TEMPLATE ("sink", GST_PAD_SINK, GST_PAD_ALWAYS, GST_STATIC_CAPS ("audio/x-raw"));

static gint64 env_ms (const char *name, gint64 fallback, gint64 lo, gint64 hi)
{
  const char *v = g_getenv (name);
  if (v == NULL || *v == 0)
    return fallback;
  gint64 ms = g_ascii_strtoll (v, NULL, 10);
  return ms < lo ? lo : ms > hi ? hi : ms;
}

static void xen_sink_init (XenSink *self)
{
  static const char *candidates[] = { "pulsesink", "pipewiresink", "alsasink", NULL };
  const gint64 buffer_ms = env_ms ("XEN_WEBAUDIO_BUFFER_MS", 30, 5, 500);
  const gint64 period_ms = env_ms ("XEN_WEBAUDIO_PERIOD_MS", 10, 1, buffer_ms);

  for (int i = 0; candidates[i] != NULL && self->inner == NULL; ++i)
  {
    GstElement *cand = gst_element_factory_make (candidates[i], "xen-inner-sink");
    if (cand == NULL)
      continue;
    /* Probe NULL -> READY so an installed pulsesink without a running Pulse/PipeWire-Pulse
       daemon cleanly falls back to pipewiresink or alsasink instead of failing playback. */
    GstStateChangeReturn probe = gst_element_set_state (cand, GST_STATE_READY);
    gst_element_set_state (cand, GST_STATE_NULL);
    if (probe == GST_STATE_CHANGE_FAILURE)
    {
      gst_object_unref (cand);
      continue;
    }
    self->inner = cand;
  }
  if (self->inner == NULL)
    return;

  GObjectClass *k = G_OBJECT_GET_CLASS (self->inner);
  if (g_object_class_find_property (k, "buffer-time") && g_object_class_find_property (k, "latency-time"))
    g_object_set (self->inner, "buffer-time", (gint64) (buffer_ms * 1000), "latency-time", (gint64) (period_ms * 1000), NULL);
  GST_INFO_OBJECT (self, "using %s, buffer %" G_GINT64_FORMAT " ms, period %" G_GINT64_FORMAT " ms",
                   GST_OBJECT_NAME (gst_element_get_factory (self->inner)), buffer_ms, period_ms);

  /* proof for the shell's menu that the web view really plays through this sink (written from the web process) */
  gchar *dir = g_build_filename (g_get_user_cache_dir (), "XenSonar", "gst", NULL);
  g_mkdir_with_parents (dir, 0755);
  gchar *path = g_build_filename (dir, "in-use.txt", NULL);
  gchar *text = g_strdup_printf ("sink=%s buffer=%" G_GINT64_FORMAT " period=%" G_GINT64_FORMAT " time=%" G_GINT64_FORMAT "\n",
                                 GST_OBJECT_NAME (gst_element_get_factory (self->inner)), buffer_ms, period_ms,
                                 g_get_real_time () / 1000000);
  g_file_set_contents (path, text, -1, NULL);
  g_free (text); g_free (path); g_free (dir);

  gst_bin_add (GST_BIN (self), self->inner);
  GstPad *target = gst_element_get_static_pad (self->inner, "sink");
  GstPad *ghost = gst_ghost_pad_new_from_template ("sink", target, gst_static_pad_template_get (&sink_template));
  gst_object_unref (target);
  gst_element_add_pad (GST_ELEMENT (self), ghost);
}

/* Properties a host sets on its audio sink (WebKit sets ts-offset) are passed on to the inner sink when it has them. */
enum { PROP_0, PROP_TS_OFFSET, PROP_SYNC, PROP_VOLUME, PROP_MUTE, PROP_STREAM_PROPERTIES };
static const char *prop_names[] = { NULL, "ts-offset", "sync", "volume", "mute", "stream-properties" };

static void xen_sink_set_property (GObject *o, guint id, const GValue *v, GParamSpec *ps)
{
  XenSink *self = (XenSink *) o;
  if (id > 0 && id < G_N_ELEMENTS (prop_names) && self->inner != NULL
      && g_object_class_find_property (G_OBJECT_GET_CLASS (self->inner), prop_names[id]))
    g_object_set_property (G_OBJECT (self->inner), prop_names[id], v);
  else if (id == 0 || id >= G_N_ELEMENTS (prop_names))
    G_OBJECT_WARN_INVALID_PROPERTY_ID (o, id, ps);
}

static void xen_sink_get_property (GObject *o, guint id, GValue *v, GParamSpec *ps)
{
  XenSink *self = (XenSink *) o;
  if (id > 0 && id < G_N_ELEMENTS (prop_names) && self->inner != NULL
      && g_object_class_find_property (G_OBJECT_GET_CLASS (self->inner), prop_names[id]))
    g_object_get_property (G_OBJECT (self->inner), prop_names[id], v);
  else if (id == 0 || id >= G_N_ELEMENTS (prop_names))
    G_OBJECT_WARN_INVALID_PROPERTY_ID (o, id, ps);
}

static GstStateChangeReturn xen_sink_change_state (GstElement *e, GstStateChange t)
{
  if (((XenSink *) e)->inner == NULL)
    return GST_STATE_CHANGE_FAILURE;   /* no usable system sink: autoaudiosink moves on to the next one */
  return GST_ELEMENT_CLASS (xen_sink_parent_class)->change_state (e, t);
}

static void xen_sink_class_init (XenSinkClass *k)
{
  GstElementClass *ek = GST_ELEMENT_CLASS (k);
  GObjectClass *gk = G_OBJECT_CLASS (k);
  gk->set_property = xen_sink_set_property;
  gk->get_property = xen_sink_get_property;
  const GParamFlags rw = G_PARAM_READWRITE | G_PARAM_STATIC_STRINGS;
  g_object_class_install_property (gk, PROP_TS_OFFSET, g_param_spec_int64 ("ts-offset", "TS Offset", "Timestamp offset in nanoseconds", G_MININT64, G_MAXINT64, 0, rw));
  g_object_class_install_property (gk, PROP_SYNC, g_param_spec_boolean ("sync", "Sync", "Sync on the clock", TRUE, rw));
  g_object_class_install_property (gk, PROP_VOLUME, g_param_spec_double ("volume", "Volume", "Linear volume", 0.0, 10.0, 1.0, rw));
  g_object_class_install_property (gk, PROP_MUTE, g_param_spec_boolean ("mute", "Mute", "Mute", FALSE, rw));
  g_object_class_install_property (gk, PROP_STREAM_PROPERTIES, g_param_spec_boxed ("stream-properties", "Stream properties", "Sound server stream properties", GST_TYPE_STRUCTURE, rw));
  gst_element_class_add_static_pad_template (ek, &sink_template);
  gst_element_class_set_static_metadata (ek, "XenSonar low-latency audio sink", "Sink/Audio",
                                         "The system audio sink with a small buffer, for XenSonar's web view", "XenSonar");
  ek->change_state = xen_sink_change_state;
}

static gboolean plugin_init (GstPlugin *plugin)
{
  return gst_element_register (plugin, "xensonarsink", GST_RANK_PRIMARY + 500, xen_sink_get_type ());
}

GST_PLUGIN_DEFINE (GST_VERSION_MAJOR, GST_VERSION_MINOR, xensonarsink, "XenSonar low-latency audio output for its web view",
                   plugin_init, "0.1", "LGPL", "XenSonar", "https://github.com/SwapticXaos/Xensonar")
