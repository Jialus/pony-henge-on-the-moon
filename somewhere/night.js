// Distant scenery painted once, in angular coordinates. The horizon sits at y=900.
export function night(canvas,compact){
  let seed=1967;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  const w=3072,h=1536;
  const scale=compact?.625:1;
  canvas.width=w*scale;canvas.height=h*scale;
  const c=canvas.getContext('2d'),tau=2*Math.PI;
  c.scale(scale,scale);
  function rect(color,x,y,a,b){c.fillStyle=color;c.fillRect(x,y,a,b)}
  function glow(x,y,r,color){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
    rect(g,x-r,y-r,2*r,2*r);
  }
  function dot(x,y,r,color){
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
  }
  const sky=c.createLinearGradient(0,90,0,900);
  ['#0e1015','#171d24','#2a333d','#495557','#81847c','#b6a38e'].forEach((v,i)=>sky.addColorStop([0,.27,.55,.77,.91,1][i],v));
  rect(sky,0,0,w,h);
  const mx=1700,my=645;
  glow(mx,my,520,'#b1c4be24');
  for(let i=0;i<5200;i++){
    const x=random()*w,y=random()*795,s=random()**7;
    c.globalAlpha=(.17+random()*.7)*Math.min(1,(795-y)/240);
    dot(x,y,.35+s*1.1,'#fffae4');
    if(s>.87)glow(x,y,5,'#c4ccc740');
  }
  c.globalAlpha=1;
  // Thin broken cloud banks stretched along the horizon.
  for(let j=0;j<60;j++){
    const x=w*random(),y=440+random()*387;
    c.save();c.translate(x,y);c.scale(1,.06+random()*.13);
    for(let i=0;i<42;i++)glow((random()-.5)*450,random()*68,18+random()*112,j%3?'#1e273008':'#eddcc506');
    c.restore();
  }
  glow(mx,my,173,'#cdd4ce30');glow(mx,my,69,'#e5e1cb44');
  glow(mx,my,34,'#ece7d651');
  dot(mx,my,14,'#cdcbbf');
  c.save();c.clip();
  for(let i=0;i<140;i++)dot(mx+random()*36-18,my+random()*36-18,random()*4,'#7668420a');
  c.restore();
  function tuft(x,y,r,color){
    c.fillStyle=color;c.beginPath();
    for(let i=0;i<16;i++){
      const a=i*tau/16,l=r*(.56+.61*random());
      c.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l*.83);
    }
    c.fill();
  }
  function tree(x,y,length,a,r,n,color){
    const X=x+Math.sin(a)*length,Y=y-Math.cos(a)*length;
    c.strokeStyle=color;c.lineWidth=r;c.lineCap='round';
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo((x+X)/2+length*(random()-.5)*.24,(y+Y)/2,X,Y);c.stroke();
    if(n>0){
      for(let i=-1;i<=1;i++)tree(X,Y,length*(.49+.39*random()),a+.62*i+.89*(random()-.5),r*.62,n-1,color);
    }else{
      for(let j=0;j<9;j++)tuft(X+length*(random()-.5)*2,Y+length*(random()-.5)*1.5,length*(.15+.55*random()),color);
    }
  }
  for(let j=0;j<4;j++){
    const color=['#565e5d','#404c4c','#2e3a39','#1b2826'][j];
    for(let x=0;x<w;x+=2){
      const y=808+26*j+23*Math.sin(x*.009+j*3)+13*Math.sin(x*.027+j)+random()*6;
      rect(color,x,y,2,h-y);
      if(j>0&&x%8===0)tree(x,y+3,4+random()*6,0,2,2,color);
    }
  }
  // A farmhouse just visible in the break between trees.
  const hx=1287,hy=869;
  rect('#1b2525',hx,hy-25,69,27);
  rect('#1b2525',hx+48,hy-44,6,20);
  c.fillStyle='#151f20';c.fill(new Path2D('M1281 845 L1298 826 H1347 L1362 845Z'));
  for(const x of [1295,1305,1337]){
    glow(x,855,30,'#e0ab7338');rect('#dabe94',x,852,4,6);glow(x,855,9,'#eac69177');
  }
  for(let i=0;i<80;i++){
    const x=w*random();
    if(Math.abs(x-1320)>47)tree(x,913,13+random()*27,random()*.26-.13,5,3,'#182423');
  }
  rect('#192623',0,900,w,h-900);
  for(let i=0;i<40;i++){
    c.save();c.translate(random()*w,870+random()*52);c.scale(1,.092);
    glow(0,0,390,'#b4bfb512');c.restore();
  }
  for(const [x,y,l,a] of [[857,975,185,.23],[2116,957,96,-.38],[2270,970,179,-.13],[1034,952,73,-.5],[1880,944,45,.34]]){
    tree(x,y,l,a,26,6,'#111c1c');
  }
  return seed;
}
