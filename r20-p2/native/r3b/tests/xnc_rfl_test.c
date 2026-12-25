/* Resident granular RFL contract: latest-state control, pitch/transport separation and owner isolation. */
#define _GNU_SOURCE
#include "../xnc.h"
#include <math.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>

static int fails;
#define CHECK(c, ...) do { if(c) printf("  ok   "); else {printf("  FAIL ");fails++;} printf(__VA_ARGS__);printf("\n"); } while(0)
static float *tab;static int32_t *tc;static int np;
static void load_presets(const char*p){FILE*f=fopen(p,"rb");uint32_t h[4];if(!f||fread(h,4,4,f)!=4)exit(2);np=h[1];tc=malloc(np*4);tab=malloc((size_t)np*XNC_MAX_TONES*XNC_TONE_STRIDE*4);if(fread(tc,4,np,f)!=np||fread(tab,4,(size_t)np*XNC_MAX_TONES*XNC_TONE_STRIDE,f)!=(size_t)np*XNC_MAX_TONES*XNC_TONE_STRIDE)exit(2);fclose(f);}
static double rms(const float*x,size_t a,size_t b){double s=0;for(size_t i=a;i<b;i++)s+=(double)x[i]*x[i];return b>a?sqrt(s/(double)(b-a)):0;}

int main(int argc,char**argv){load_presets(argc>1?argv[1]:"presets.bin");const int sr=48000, af=sr*2;float*asset=calloc((size_t)af*2,sizeof(float));
  for(int i=0;i<af;i++){double t=(double)i/sr;asset[2*i]=(float)(.30*sin(2*M_PI*173*t)+.10*sin(2*M_PI*347*t));asset[2*i+1]=(float)(.28*sin(2*M_PI*173*t+.2)+.09*sin(2*M_PI*521*t));}
  const size_t cap=sr*3;float *fl=calloc(cap,4),*fr=calloc(cap,4),*rl=calloc(cap,4),*rr=calloc(cap,4);float L[128],R[128];xnc_tap tap={.foundation_l=fl,.foundation_r=fr,.rfl_l=rl,.rfl_r=rr,.capacity=cap};
  xnc_config c={.sample_rate=sr,.block=128,.lead_blocks=3,.foundation_enabled=true,.foundation_tone_hz=220,.rfl_asset=asset,.rfl_asset_frames=(uint32_t)af,.rfl_default_gain=.10f};
  xnc_engine*e=xnc_create(&c,tab,tc,np);CHECK(e!=NULL,"engine with resident RFL created");if(!e)return 2;xnc_set_tap(e,&tap);CHECK(xnc_lanes_start(e,0)==0,"all dynamic lanes start");
  xnc_rfl_control_state st={.generation=1,.source_frame=0,.playback_rate=1.0f,.gain=.12f,.lead_sec=.015f,.gate=1};CHECK(xnc_submit_rfl_control(e,&st)==0,"initial latest-state control admitted");
  /* Pace below realtime just enough for the worker to stay ahead; the owner itself never waits. */
  for(int b=0;b<300;b++){xnc_render(e,L,R,128);usleep(600);}
  CHECK(rms(rl,12000,30000)>.002,"resident RFL becomes audible (rms %.5f)",rms(rl,12000,30000));
  /* Foundation test tone must be sample-exact independent of RFL work. */
  double maxerr=0,ph=0,inc=2*M_PI*220.0/sr;for(size_t i=0;i<tap.written;i++){double ex=.2*sin(ph);ph+=inc;if(ph>=2*M_PI)ph-=2*M_PI;double d=fabs((double)fl[i]-ex);if(d>maxerr)maxerr=d;}CHECK(maxerr<2e-6,"Foundation is sample-exact while RFL runs (max err %.9g)",maxerr);

  /* Multiple writes collapse to the latest committed state; no queue/backlog exists. */
  for(int i=0;i<20;i++){st.source_frame=(uint32_t)((i*1700)%af);st.playback_rate=.75f+.03f*i;st.gain=.08f+.001f*i;xnc_submit_rfl_control(e,&st);}for(int b=0;b<60;b++){xnc_render(e,L,R,128);usleep(600);}xnc_stats xs;xnc_get_stats(e,&xs);CHECK(xs.rfl_controls>=21 && xs.rfl_controls_applied<xs.rfl_controls,"rapid controls are coalesced/latest-wins (%llu published, %llu applied)",(unsigned long long)xs.rfl_controls,(unsigned long long)xs.rfl_controls_applied);

  /* A committed-lane stall may remove only RFL frames. Foundation must continue exactly. */
  size_t before=tap.written;xnc_debug_stall_rfl(e,90);for(int b=0;b<120;b++){xnc_render(e,L,R,128);usleep(600);}xnc_get_stats(e,&xs);double max2=0;ph=inc*(double)before;ph=fmod(ph,2*M_PI);for(size_t i=before;i<tap.written;i++){double ex=.2*sin(ph);ph+=inc;if(ph>=2*M_PI)ph-=2*M_PI;double d=fabs((double)fl[i]-ex);if(d>max2)max2=d;}CHECK(max2<2e-6,"Foundation survives forced 90ms RFL stall sample-exactly (%.9g)",max2);CHECK(xs.rfl_frames_missed>0 || xs.rfl_lane_skips>0,"RFL degraded locally during stall (miss %llu, skips %llu)",(unsigned long long)xs.rfl_frames_missed,(unsigned long long)xs.rfl_lane_skips);

  /* Gate-off becomes cheap resident silence, not a backlog. */
  st.gate=0;st.gain=0;xnc_submit_rfl_control(e,&st);for(int b=0;b<100;b++){xnc_render(e,L,R,128);usleep(600);}size_t w=tap.written;CHECK(rms(rl,w>5000?w-5000:0,w)<1e-5,"gate-off settles to local silence (%.8f)",rms(rl,w>5000?w-5000:0,w));
  xnc_destroy(e);

  /* Transport rate is independent of pitch. A 2 s source stretched to a 4 s musical loop has
   * transport_rate=.5: after 1.4 s its grain centres must still live in the positive first half,
   * while playback_rate remains 1.0 (no pitch-down). */
  float *step_asset=calloc((size_t)af*2,sizeof(float));
  for(int i=0;i<af;i++){float v=i<sr?.20f:-.20f;step_asset[2*i]=v;step_asset[2*i+1]=v;}
  const size_t cap2=sr*2;float *r2l=calloc(cap2,4),*r2r=calloc(cap2,4);xnc_tap tap2={.rfl_l=r2l,.rfl_r=r2r,.capacity=cap2};
  xnc_config c2={.sample_rate=sr,.block=128,.lead_blocks=3,.foundation_enabled=false,.rfl_asset=step_asset,.rfl_asset_frames=(uint32_t)af,.rfl_transport_rate=.5f,.rfl_default_gain=.2f};
  xnc_engine *e2=xnc_create(&c2,tab,tc,np);CHECK(e2!=NULL,"half-speed transport engine created");
  if(e2){xnc_set_tap(e2,&tap2);CHECK(xnc_lanes_start(e2,0)==0,"half-speed transport lanes start");xnc_rfl_control_state s2={.generation=1,.source_frame=0,.playback_rate=1.0f,.gain=.2f,.lead_sec=0,.gate=1};xnc_submit_rfl_control(e2,&s2);for(int b=0;b<570;b++){xnc_render(e2,L,R,128);usleep(600);}size_t t2=tap2.written;double mean=0;size_t a2=t2>5000?t2-5000:0;for(size_t i=a2;i<t2;i++)mean+=r2l[i];mean/=t2>a2?(double)(t2-a2):1.0;CHECK(mean>.02,"transport .5 preserves first-half material phase at 1.4 s (mean %.5f)",mean);xnc_destroy(e2);}
  free(step_asset);free(r2l);free(r2r);free(asset);free(fl);free(fr);free(rl);free(rr);free(tab);free(tc);printf(fails?"%d FAILED\n":"resident RFL contract PASS\n",fails);return fails?1:0;}
