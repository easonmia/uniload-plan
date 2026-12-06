import type { Cargo, Plan } from './types';
const defaults: Omit<Cargo,'id'|'name'|'lot'|'length'|'width'|'height'|'x'|'z'|'y'> = {
  kind:'timber', quantity:104, unitWidth:.1,unitHeight:.05,perLayer:8,
  bearerHeight:.15,bearerCount:3,bearerWidth:.09,rotated:false,status:'loaded',weightKg:null,estimatedKg:null,note:''
};
export function createSeed(): Plan {
  return {schema:1,title:'Flecture · Two-stop delivery',note:'Example order. Unload Lot 1 first; review support and the remaining load after site changes.',
    vehicle:{name:'Crane truck · Standard deck',plate:'DEMO 01',brand:'YOUR BRAND',logo:'',color:'#235f62',length:6.5,width:2.5,deckHeight:1.25,cabHeight:3.1,maxHeight:4.3,payloadKg:null,crane:true},
    lots:[{id:'lot1',name:'Lot 1',address:'Flecture · Lot 1 (example address)',note:'First stop. Keep upper cargo accessible.'},{id:'lot2',name:'Lot 2',address:'Flecture · Lot 2 (example address)',note:'Second stop. Review the remaining cargo before unloading.'}],
    cargo:[
      {...defaults,id:'L1-A',name:'H1 timber · 100 × 50',lot:'lot1',length:6,width:.8,height:.65,x:.31,z:.25,y:.69,estimatedKg:1560,note:'Custom 104-piece pack; dimensions have not been measured.'},
      {...defaults,id:'L1-B',name:'H1 timber · 100 × 50',lot:'lot1',length:6,width:.8,height:.65,x:1.11,z:.25,y:.235,estimatedKg:1560,note:'Review the span and bearing capacity of the plywood below.'},
      {...defaults,id:'L2-A',name:'H1 timber · 250 × 50',lot:'lot2',length:6,width:.96,height:.54,quantity:48,unitWidth:.24,unitHeight:.045,perLayer:4,x:.15,z:.25,y:0,estimatedKg:1555.2,note:'Reference dressed 240×45 mm; 4 per layer, 12 layers.'},
      ...(['L2-B','L2-C'] as const).map((id,i):Cargo => ({...defaults,id,name:'Plywood · 17 mm',lot:'lot2',kind:'plywood',length:2.4,width:1.2,height:.085,quantity:5,unitWidth:1.2,unitHeight:.017,perLayer:1,x:1.11,z:.25+i*2.4,y:0,estimatedKg:145.2,note:'Example pack of 5 sheets. Bearer dimensions are editable examples.'}))
    ]};
}
