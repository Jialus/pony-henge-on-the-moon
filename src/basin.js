// Seeded value noise keeps the ridges and the scree in the same places on reload.
function hash(i,j){
  let h=Math.imul(i,374761393)+Math.imul(j,668265263);
  h=Math.imul(h^(h>>>13),1274126177);
  return ((h^(h>>>16))>>>0)/2147483648-1;
}
export function noise(x,z){
  const i=Math.floor(x),j=Math.floor(z);
  let a=x-i,b=z-j;
  a*=a*(3-2*a);
  b*=b*(3-2*b);
  return (1-b)*((1-a)*hash(i,j)+a*hash(i+1,j))+
    b*((1-a)*hash(i,j+1)+a*hash(i+1,j+1));
}
function smooth(v){
  const t=Math.max(0,Math.min(1,v));
  return t*t*(3-2*t);
}
export function basin(sites){
  // Blend level patches into the basin so moving rails always meet the soil.
  function clearance(x,z){
    let d=Infinity;
    for(const [,px,pz] of sites)d=Math.min(d,(x-px)**2+(z-pz)**2);
    return Math.sqrt(d);
  }
  function relief(x,z){
    const edge=smooth((Math.sqrt(x*x+z*z)-15)/26);
    const u=x+3*noise(x/12,z/12),v=z+2*noise(z/10,x/10);
    const ridge=1-Math.abs(noise(u/11,v/8));
    const hills=edge*(1.5+2.4*noise(u/22,v/19)+2.6*ridge**2+
      .86*noise(u/4,v/3)+.43*noise(u,v)+.16*noise(3*x,3*z));
    return hills*.51+.21*noise(x/5,z/4)+.069*noise(x/2,z/1.7)+.023*noise(x*2,z*2);
  }
  return {clearance,relief,blend:(x,z)=>smooth((clearance(x,z)-2.96)/2.7)};
}
