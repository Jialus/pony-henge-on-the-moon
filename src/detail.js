// Exchange only the asset children. Suspensions, cloth and pivots stay live.
export function skin(parent, initial){
  let active=initial;
  parent.add(active);
  return function show(next){
    if(active===next)return;
    parent.remove(active);
    parent.add(next);
    active=next;
  };
}

export function detail(load){
  let pending;
  return async function request(){
    if(!pending)pending=load().catch(error=>{
      pending=null;
      throw error;
    });
    return pending;
  };
}
