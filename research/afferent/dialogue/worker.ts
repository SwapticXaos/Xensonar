import {score,type Stereo} from './score';
import {split} from './separate';
self.onmessage=({data}:{data:{a?:Stereo,b?:Stereo,follow:boolean,threshold:number}})=>{
 const {a,b}=data.a&&data.b?{a:data.a,b:data.b}:score();
 const {left,right,offsets}=split(a,b,data.follow,data.threshold);
 self.postMessage({a,b,left,right,offsets},{transfer:[...a,...b,...left,...right,offsets].map(c=>c.buffer)});
}
