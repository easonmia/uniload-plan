/** Keep a drag owned by its initiating finger, even when a second touch arrives. */
export class PointerSession {
  private active:number|null=null;
  begin(id:number):boolean {if(this.active!==null)return false;this.active=id;return true;}
  owns(id:number):boolean {return this.active===id;}
  end(id:number):boolean {if(!this.owns(id))return false;this.active=null;return true;}
  reset():void {this.active=null;}
}
