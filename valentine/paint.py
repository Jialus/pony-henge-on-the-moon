"""Bake colour and relief together, in the coordinate system of the painted panel."""
import bpy
import numpy as np

def paths(start,*segments):
    p=[start]
    for c1,c2,end in segments:
        t=np.linspace(0,1,49)[1:,None]
        p.extend((1-t)**3*np.array(p[-1])+3*t*(1-t)**2*c1+3*t*t*(1-t)*c2+t**3*end)
    return np.array(p)

# The left lobe is slightly higher, and the bottom leans to the right.
heart=paths((378,87),((306,21),(210,-20),(160,65)),
    ((123,128),(169,222),(211,270)),((254,321),(350,394),(386,417)),
    ((451,383),(539,315),(572,256)),((611,184),(634,99),(575,56)),
    ((530,23),(440,28),(378,87)))
leaves=[
 paths((356,449),((287,367),(113,304),(57,385)),((48,399),(66,418),(86,402)),
       ((127,376),(139,355),(203,369)),((264,378),(309,420),(356,449))),
 paths((405,448),((446,398),(580,353),(655,385)),((706,406),(738,455),(705,448)),
       ((668,440),(665,403),(596,397)),((504,390),(453,426),(405,448))),
 paths((363,475),((331,455),(267,458),(257,491)),((249,519),(289,506),(305,493)),
       ((320,480),(337,477),(363,475))),
 paths((418,477),((486,467),(536,506),(507,525)),((487,535),(473,484),(418,477)))]

def bind(m,values,label,normal=False):
    h,w=values.shape[:2]
    image=bpy.data.images.new(label,width=w,height=h,alpha=False)
    if normal:image.colorspace_settings.name='Non-Color'
    rgba=np.ones((h,w,4),dtype=np.float32)
    rgba[:,:,:3]=np.clip(values[::-1],0,1)
    image.pixels.foreach_set(rgba.ravel())
    image.pack()
    nodes,links=m.node_tree.nodes,m.node_tree.links
    tex=nodes.new('ShaderNodeTexImage')
    tex.image=image
    tex.location=(-630,-320 if normal else 100)
    output=tex.outputs['Color']
    if normal:
        node=nodes.new('ShaderNodeNormalMap')
        node.location=(-310,-280)
        links.new(output,node.inputs['Color'])
        output=node.outputs['Normal']
    links.new(output,nodes['Principled BSDF'].inputs['Normal' if normal else 'Base Color'])

def relief(m,height,label,scale):
    dy,dx=np.gradient(height)
    n=np.stack([-scale*dx,scale*dy,np.ones_like(dx)],axis=-1)
    n/=np.linalg.norm(n,axis=-1,keepdims=True)
    bind(m,.5+.5*n,label,True)

def bake(m):
    rng=np.random.default_rng(731)
    y,x=np.mgrid[:1088,:1536].astype(np.float32)/2
    def noise(step):
        a,b=x/step,y/step
        i,j=a.astype(int),b.astype(int)
        u,v=a-i,b-j
        u,v=u*u*(3-2*u),v*v*(3-2*v)
        r=rng.standard_normal((j.max()+2,i.max()+2)).astype(np.float32)
        return ((1-u)*((1-v)*r[j,i]+v*r[j+1,i])+u*((1-v)*r[j,i+1]+v*r[j+1,i])).astype(np.float32)
    grit=noise(1.1)
    broad=noise(14)
    fine=noise(4)
    # Rasterise only a narrow band around each path. Its distance field
    # controls the meniscus and the bristle streaks that follow the perimeter.
    dist=np.full_like(x,36)
    for outline in [heart,*leaves]:
        for a,b in zip(outline,outline[1:]):
            i,j=np.maximum(0,(np.minimum(a,b)-36)*2).astype(int)
            k,l=((np.maximum(a,b)+36)*2).astype(int)
            sl=np.s_[j:l,i:k]
            u,v=x[sl]-a[0],y[sl]-a[1]
            dx,dy=b-a
            t=np.clip((u*dx+v*dy)/(dx*dx+dy*dy),0,1)
            dist[sl]=np.minimum(dist[sl],np.hypot(u-t*dx,v-t*dy))
    d=dist+.35*fine+.18*grit
    def ridge(c,w):return np.exp(-((d-c)/w)**2)
    red=y<np.maximum(325,429-.66*abs(x-386))
    sweep=np.where(x<378,-1,1)
    # Broad overlapping passes run up each lobe and meet in the middle.
    q=(x-378)*sweep-.38*(y-190)+.0024*(y-190)**2+.7*fine+2.7*broad+3*np.sin(.041*y+.015*x)
    strokes=.5*np.sin(.43*q)+.3*np.sin(1.33*q)+.2*np.sin(2.47*q)
    # Long filaments wander and break up where the brush ran dry.
    rake=d*(1+.098*broad)+.49*fine
    grooves=(np.sin(.98*rake)+.55*np.sin(2.64*rake)+.24*np.sin(4.1*rake))
    grooves*=np.clip(1-dist/21,0,1)*np.clip(.78+.34*broad,.25,1.25)
    edge=ridge(1.65,1.18)+.44*ridge(4,1.3)+.19*ridge(8,1.6)
    wear=np.exp(-((y-299-.071*(x-305))/1.35)**2-((x-332)/47)**2)
    wear+=np.exp(-((x-374)/4)**2-((y-358)/5)**2)
    dry=np.exp(-((x-308)/14)**2-((y-415)/14)**2)*np.clip(.58+.48*fine,0,1)
    h=edge*np.where(red,.55,.83)+.013*grit+.022*fine+.039*broad
    h+=np.where(red,.051*strokes+.042*grooves-.18*wear,.132*grooves-.34*dry)
    h+=.62*np.clip(dist/2,0,1)
    rgb=np.where(red[:,:,None],[.807,.032,.114],[.164,.568,.343])
    value=1+.016*grit+.018*fine+.024*broad
    value+=np.where(red,.032*strokes+.036*grooves-.14*edge,.23*grooves-.38*edge)
    rgb*=np.maximum(.23,value)[:,:,None]
    wear+=np.exp(-((x-165-.12*(y-100))/1.8)**2-((y-104)/15)**2)
    wear+=np.exp(-((x-582+.39*(y-205))/1.35)**2-((y-205)/19)**2)
    fade=np.where(red,.26*wear,.76*dry+.29*np.exp(-((x-325)/69)**2-((y-417)/40)**2))
    fade+=np.clip((fine+.46*grit-1.99)*.34,0,.48)*np.exp(-((y-394)/44)**2)
    rgb+=fade[:,:,None]*([.8,.71,.51]-rgb)
    bind(m,rgb,'Pigment and dry brush')
    relief(m,h,'Raised paint and brush tracks',.91)

def scroll(m):
    y,x=np.mgrid[:128,:512]
    d=np.minimum(y,127-y)+1.2*np.sin(.045*x+.13*y)
    relief(m,1.15*np.exp(-((d-7)/5)**2)+.14*np.sin(.51*d+.8*np.sin(.06*x))+.04*np.sin(1.6*d),
           m.name+' brush grooves',.94)
