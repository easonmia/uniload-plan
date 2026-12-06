export class DoubleTapSession {
 private previous:{id:string;x:number;y:number;time:number}|null=null;
 tap(id:string,x:number,y:number,time:number):boolean {
  const p=this.previous;
  if(p&&p.id===id&&time>=p.time&&time-p.time<=350&&Math.hypot(x-p.x,y-p.y)<=18){this.previous=null;return true;}
  this.previous={id,x,y,time};return false;
 }
 reset():void {this.previous=null;}
}
