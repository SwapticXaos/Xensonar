/* Patient-neutral RELEASE contract: force one cloned preset to be sustain-capable instead of
 * depending on an Arena/demo preset name. Tests ordering, lane ownership and reserved capacity. */
#define _GNU_SOURCE
#include "../xnc.h"
#include <math.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static int fails;
#define CHECK(c, ...) do { if (c) printf("  ok   "); else { printf("  FAIL "); fails++; } printf(__VA_ARGS__); printf("\n"); } while (0)

static float *tab; static int32_t *tc; static int np;
static void load_presets(const char *p) {
  FILE *f=fopen(p,"rb"); uint32_t h[4];
  if(!f || fread(h,4,4,f)!=4 || h[2]!=XNC_MAX_TONES || h[3]!=XNC_TONE_STRIDE) { fprintf(stderr,"bad presets.bin\n"); exit(2); }
  np=(int)h[1]; tc=malloc((size_t)np*sizeof(*tc)); tab=malloc((size_t)np*XNC_MAX_TONES*XNC_TONE_STRIDE*sizeof(*tab));
  if(fread(tc,sizeof(*tc),(size_t)np,f)!=(size_t)np || fread(tab,sizeof(*tab),(size_t)np*XNC_MAX_TONES*XNC_TONE_STRIDE,f)!=(size_t)np*XNC_MAX_TONES*XNC_TONE_STRIDE) exit(2);
  fclose(f);
  /* Make preset 0 a deterministic one-tone held voice while keeping the patient's bank/layout. */
  tc[0]=1; float *T=tab;
  T[0]=1.0f; T[1]=0.35f; T[2]=18000.0f; T[3]=0.7f; T[4]=0.0f; T[5]=0.30f;
  T[6]=0.0f; T[7]=0.002f; T[8]=0.70f; T[9]=0.025f; T[10]=0.0f; T[11]=0.0f;
}

typedef struct { xnc_engine *e; xnc_tap tap; float L[128],R[128]; } env_t;
static env_t *env_new(int start) {
  env_t *v=calloc(1,sizeof(*v));
  xnc_config c={.sample_rate=48000,.block=128,.lead_blocks=2,.foundation_enabled=false,.inline_lanes=true};
  v->e=xnc_create(&c,tab,tc,np); if(!v->e){fprintf(stderr,"xnc_create failed\n");exit(2);} 
  v->tap.capacity=48000; v->tap.player_l=calloc(v->tap.capacity,4); v->tap.player_r=calloc(v->tap.capacity,4);
  v->tap.secondary_l=calloc(v->tap.capacity,4); v->tap.secondary_r=calloc(v->tap.capacity,4); xnc_set_tap(v->e,&v->tap);
  if(start && xnc_lanes_start(v->e,0)!=0){fprintf(stderr,"lanes start failed\n");exit(2);} return v;
}
static void env_free(env_t *v){xnc_destroy(v->e);free(v->tap.player_l);free(v->tap.player_r);free(v->tap.secondary_l);free(v->tap.secondary_r);free(v);}
static void run_frames(env_t *v,int n){while(n>0){int k=n>128?128:n;xnc_render(v->e,v->L,v->R,k);n-=k;}}
static double rms(const float*x,size_t a,size_t b){double s=0;for(size_t i=a;i<b;i++)s+=(double)x[i]*x[i];return b>a?sqrt(s/(double)(b-a)):0;}
static int send_cmd(env_t*v,int op,uint32_t tok,int hold){xnc_cmd c={0};c.meta=(uint32_t)op;c.token=tok;c.epoch=xnc_epoch(v->e);c.born_ns=xnc_now_ns();c.freq=330;c.peak=.7f;c.flags=1u|(hold?(1u<<16):0);return xnc_submit(v->e,&c);}

int main(int argc,char**argv){load_presets(argc>1?argv[1]:"presets.bin");
  printf("key-up may overtake key-down without producing a zombie hold\n");
  { env_t*v=env_new(1); uint32_t t=17; CHECK(send_cmd(v,XNC_OP_PLAYER,t,1)==0,"attack admitted"); CHECK(send_cmd(v,XNC_OP_RELEASE,t,0)==0,"release admitted independently"); run_frames(v,16000); CHECK(rms(v->tap.player_l,10000,15000)<1e-5,"player is silent after overtaken release (%.8f)",rms(v->tap.player_l,10000,15000)); xnc_stats s;xnc_get_stats(v->e,&s);CHECK(s.release_pending_used>=1,"pending release consumed (%llu)",(unsigned long long)s.release_pending_used);env_free(v); }

  printf("lane bit routes Secondary release without touching Player\n");
  { env_t*v=env_new(1);uint32_t p=23,q=23u|XNC_TOKEN_SECONDARY;send_cmd(v,XNC_OP_PLAYER,p,1);send_cmd(v,XNC_OP_SECONDARY,q,1);run_frames(v,6000);send_cmd(v,XNC_OP_RELEASE,q,0);run_frames(v,6000);double pr=rms(v->tap.player_l,9000,11500),sr=rms(v->tap.secondary_l,9000,11500);CHECK(pr>0.005 && sr<1e-5,"player stays (%.5f), secondary ends (%.8f)",pr,sr);env_free(v); }

  printf("attack saturation cannot consume RELEASE capacity\n");
  { env_t*v=env_new(0);int ok=0,full=0;for(int i=0;i<XNC_CMD_CAP+16;i++){int r=send_cmd(v,XNC_OP_PLAYER,1000u+(uint32_t)i,0);if(r==XNC_OK)ok++;else if(r==XNC_E_FULL)full++;}int rr=send_cmd(v,XNC_OP_RELEASE,7,0);CHECK(ok==XNC_CMD_CAP && full==16,"attack ring bounded at %d",XNC_CMD_CAP);CHECK(rr==XNC_OK,"release still admitted when attack ring is full");int ctlok=1;for(int i=1;i<XNC_CTL_CAP;i++)ctlok&=(send_cmd(v,XNC_OP_RELEASE,7000u+(uint32_t)i,0)==XNC_OK);int over=send_cmd(v,XNC_OP_RELEASE,9999,0);CHECK(ctlok && over==XNC_E_CTL_FULL,"control ring has explicit bounded capacity %d",XNC_CTL_CAP);env_free(v); }

  free(tab);free(tc);printf(fails?"%d FAILED\n":"release patient contract PASS\n",fails);return fails?1:0;}
