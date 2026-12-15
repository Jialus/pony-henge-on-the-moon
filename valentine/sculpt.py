"""Build Valentine in Blender 4.4. Design space is X right, Y up, Z near."""
from pathlib import Path
from math import exp, cos, sin, sqrt, pi, hypot
import bpy as b
import numpy as np
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
art = root / 'artwork'
art.mkdir(exist_ok=True)
b.ops.wm.read_factory_settings(use_empty=True)
scene = b.context.scene

def mat(name,color,rough=.39,metal=0):
    m=b.data.materials.new(name)
    m.use_nodes=True
    node=m.node_tree.nodes['Principled BSDF']
    node.inputs['Base Color'].default_value=(*color,1)
    node.inputs['Roughness'].default_value=rough
    node.inputs['Metallic'].default_value=metal
    return m

ivory=mat('Butter enamel',(.844,.751,.556),.36)
red=mat('Cherry lacquer',(.431,.015,.026),.248)
heart=mat('Vermilion',(.455,.019,.024),.445)
green=mat('Clover',(.037,.308,.137),.44)
mint=mat('Mint dowels',(.045,.306,.146),.31)
hide=mat('Bottle green leather',(.006,.026,.023),.49)
felt=mat('Raw underside',(.36,.374,.32),.83)

black=mat('Glass',(.01,.006,.004),.17)
steel=mat('Nickel',(.393,.342,.278),.32,.87)
chip=mat('End grain',(.307,.21,.131),.84)
linen=mat('Pale blue ticking',(.438,.531,.553),.87)

def xyz(x,y,z):
    return (x,-z,y)


def finish(name, vertices, faces, mat, mapping=None):
    mesh = b.data.meshes.new(name)
    mesh.from_pydata(vertices,[],faces)
    mesh.update()
    ob = b.data.objects.new(name,mesh)
    scene.collection.objects.link(ob)
    mesh.materials.append(mat)
    if mapping:
        uv = mesh.uv_layers.new(name='Board cut')
        for loop in mesh.loops:
            u,v = mapping(*vertices[loop.vertex_index])
            uv.data[loop.index].uv = (u/5.5,v/(5.5*5/6))
    return ob


def soften(points, times=2):
    p = [Vector(t) for t in points]
    for _ in range(times):
        p = [a.lerp(c,t) for a,c in zip(p,p[1:]+p[:1]) for t in (.23,.77)]
    return p


def panel(name, outline, z, thickness, radius, mat=ivory, horizontal=False, smooth=2):
    """A routed plank with a smaller round-over in the tightest inside corners."""
    p = soften(outline,smooth)
    n = len(p)
    if sum(a.x*c.y-a.y*c.x for a,c in zip(p,p[1:]+p[:1])) < 0:
        p.reverse()
    inset = []
    for i, v in enumerate(p):
        a, c = v-p[i-1], p[(i+1)%n]-v
        u, w = a.normalized(), c.normalized()
        normal = (u+w).normalized()
        bend = max(0,u.x*w.y-u.y*w.x)
        width = min(radius,.8*min(a.length,c.length)/max(.001,bend))
        inset.append(Vector((-normal.y,normal.x))*width)
    # Bound the radius by the nearest opposing edge (a tangent circle must
    # fit inside the outline). Especially important at the ear and split hoof.
    samples = np.array(p)
    for point, offset in zip(samples,inset):
        delta = samples-point
        along = delta @ np.array(offset.normalized())
        close = along>1e-6
        if close.any():
            bound = (np.sum(delta[close]**2,axis=1)/(2*along[close])).min()
            offset.length = min(offset.length, .82*bound)
    # Gradual transitions across tight curls prevent kinks in the specular highlight.
    for _ in range(4):
        lengths = [v.length for v in inset]
        for i,v in enumerate(inset):
            v.length = min(v.length, lengths[i-1]+.45*(p[i]-p[i-1]).length,
                           lengths[(i+1)%n]+.45*(p[i]-p[(i+1)%n]).length)
    vertices = []
    for s in (-1,1):
        for k in range(7):
            theta = pi/12*(k if s>0 else 6-k)
            for point, offset in zip(p,inset):
                x,y = point+offset*(1-cos(theta))
                d = z+s*(thickness/2-radius*(1-sin(theta)))
                vertices.append((x,y,d) if horizontal else xyz(x,y,d))
    faces = [list(reversed(range(n)))]
    for j in range(13):
        for i in range(n):
            a,c = j*n+i,j*n+(i+1)%n
            faces.append((a,c,c+n,a+n))
    faces.append(list(range(13*n,14*n)))
    ob = finish(name,vertices,faces,mat)
    mesh = ob.data
    for f in mesh.polygons:
        f.use_smooth = True
    # Preserve the broad planar faces even with many concave scallops.
    normals = [v.normal.copy() for v in mesh.vertices]
    for i in range(n):
        normals[i] = Vector((0,0,-1) if horizontal else (0,1,0))
        normals[13*n+i] = -normals[i]
    mesh.normals_split_custom_set_from_vertices(normals)
    return ob


def ball(name,p,r,m):
    b.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=18,location=xyz(*p))
    o=b.context.object
    o.name=name
    o.scale=(r[0],r[2],r[1])
    o.data.materials.append(m)
    for f in o.data.polygons:f.use_smooth=True
    return o

def cylinder(name,p,length,r,m):
    b.ops.mesh.primitive_cylinder_add(vertices=48,radius=r,depth=length,location=xyz(*p),rotation=(pi/2,0,0))
    ob=b.context.object
    ob.name=name
    ob.data.materials.append(m)
    for face in ob.data.polygons:face.use_smooth=len(face.vertices)==4
    return ob

def ring(x,y,z,r,w,m):
    b.ops.mesh.primitive_torus_add(major_segments=72,minor_segments=24,major_radius=r,minor_radius=w,
                                  rotation=(pi/2,0,0),location=xyz(x,y,z))
    ob=b.context.object
    ob.data.materials.append(m)
    for f in ob.data.polygons:f.use_smooth=True

def bezier(points,n=36):
    a,c,d,e=[Vector(p) for p in points]
    return [a*(1-u)**3+3*c*u*(1-u)**2+3*d*u*u*(1-u)+e*u**3 for u in np.linspace(0,1,n)]

def brush(points,z,m):
    # Each control point carries the radius of the brush. Keep the centreline
    # asymmetric and taper the ends like the strokes on the original.
    path=bezier(points)
    verts=[]
    for j,(x,y,r) in enumerate(path):
        t=path[min(j+1,len(path)-1)]-path[max(j-1,0)]
        dx,dy=t.y/hypot(t.x,t.y),-t.x/hypot(t.x,t.y)
        if j==len(path)-1 and r>.02:
            r*=.41
        for s in (-1,1):
            w=s*r*(1+.065*sin(j*1.4)+.05*sin(j*.56+s))
            verts.append(xyz(x+w*dx,y+w*dy,z))
    ob=finish('Brush stroke',verts,[(i,i+1,i+3,i+2) for i in range(0,len(verts)-2,2)],m)
    uv=ob.data.uv_layers.new(name='Brush direction')
    for loop in ob.data.loops:
        j,k=divmod(loop.vertex_index,2)
        uv.data[loop.index].uv=(j/(len(path)-1),k)

import runpy
paint=runpy.run_path(str(root/'valentine/paint.py'))
pigment=mat('Hand painted enamel',(1,1,1),.247)
paint['bake'](pigment)
for enamel in (green,heart):paint['scroll'](enamel)


def folk_art(s):
    z=s*.654
    x=.123
    for index,contour in enumerate([paint['heart'],*paint['leaves']]):
        pts=[]
        for i,(u,v) in enumerate(contour[:-1]):
            jitter=.42*sin(i*1.917)+.31*sin(i*.42)
            pts.append((u+jitter,v+.52*sin(i*1.28)))
        vertices=[xyz(x+(u-386)*.00131,.46+(417-v)*.00131,z) for u,v in pts]
        ids=list(range(len(pts)))
        if (s>0) != (sum(a[0]*c[1]-c[0]*a[1] for a,c in zip(pts,pts[1:]+pts[:1]))<0):
            ids.reverse()
        ob=finish('Painted heart' if index==0 else 'Painted sprig',vertices,[ids],pigment)
        uv=ob.data.uv_layers.new(name='Folk art')
        for loop in ob.data.loops:
            u,v=pts[loop.vertex_index]
            uv.data[loop.index].uv=(u/768,1-v/544)
    for side in (-1,1):
        layer=0
        def stroke(points,m):
            nonlocal layer
            layer+=1
            brush([(x+side*a,h,r) for a,h,r in points],z+s*.00018*layer,m)
        stroke([(1.01,.372,.003),(1.088,.591,.032),(1.358,.55,.01),(1.451,.507,.014)],heart)
        stroke([(1.444,.514,.013),(1.493,.457,.019),(1.532,.53,.011),(1.472,.532,.002)],heart)
        stroke([(1.574,.506,.002),(1.508,.513,.014),(1.539,.584,.019),(1.619,.563,.012)],heart)
        stroke([(1.619,.563,.012),(1.769,.54,.008),(1.946,.667,.019),(1.947,.79,.025)],heart)
        stroke([(1.486,.452,.001),(1.532,.492,.016),(1.499,.648,.012),(1.582,.665,.003)],green)
        stroke([(1.526,.599,.003),(1.564,.649,.016),(1.622,.662,.022),(1.647,.625,.007)],green)
        stroke([(1.515,.601,.002),(1.463,.65,.015),(1.454,.676,.025),(1.493,.653,.003)],green)
        stroke([(1.513,.509,.003),(1.462,.471,.011),(1.426,.498,.014),(1.419,.442,.003)],green)

# Both lower edges follow the same circle used by the runtime rolling constraint.
R=3.83
def rise(x):return R-sqrt(R**2-x*x)
runner=[(x,rise(x)) for x in np.linspace(-2.24,2.24,100)]
runner += [(2.42,.851),(2.536,.987),(2.496,1.141),(2.363,1.197),(2.241,1.121),
           (2.078,.902),(1.81,.767),(1.474,.737),(1.135,.813),(.877,1.034),(.759,1.361),
           (.754,1.382),(-.849,1.382),(-.891,1.193),(-1.068,.962),(-1.31,.787),(-1.646,.718),
           (-1.936,.783),(-2.159,.965),(-2.266,1.14),(-2.394,1.185),(-2.512,1.102),
           (-2.515,.979),(-2.424,.843)]
for s in (-1,1):
    plank=panel('Cradle',runner,s*.609,.087,.019,smooth=2)
    cutter=cylinder('Bore',(-2.366,1.013,s*.609),.24,.031,chip)
    b.context.view_layer.objects.active=plank
    mod=plank.modifiers.new('Missing front stretcher','BOOLEAN')
    mod.operation='DIFFERENCE'
    mod.object=cutter
    b.ops.object.modifier_apply(modifier=mod.name)
    b.data.objects.remove(cutter,do_unlink=True)
    ring(-2.366,1.013,s*.652,.039,.009,chip)
    ring(-2.366,1.013,s*.654,.055,.003,chip)
    for sign in (-1,1):
        for j in range(3):
            ball('Painted peg',(-.044+sign*(.718+.10*j),1.15-.381*j,s*.654),(.036,.036,.027),ivory)
    folk_art(s)
    ball('Green end cap',(2.363,1.026,s*.66),(.083,.083,.047),mint)
cylinder('Rear stretcher',(2.363,1.026,0),1.32,.068,mint)
# Cut the projecting steps in side elevation, including a short rounded toe.
for s in (-1,1):
    outline=[(.57,.439),(.994,.439),(1.033,.427),(1.044,.402),
             (1.038,.362),(1.011,.353),(.958,.353),(.685,.176),(.57,.162)]
    step=panel('Wedge footrest',[(s*z,h) for z,h in outline],0,.084,.012,mint,smooth=1)
    step.rotation_euler.z=-pi/2
    step.location.x=-.424
panel('Step rail',[(-.466,-.61),(-.382,-.61),(-.382,.61),(-.466,.61)],.305,.268,.011,mint,True,0)
for a in [-.691,.61]:
    panel('Internal brace',[(a-.068,-.61),(a+.068,-.61),(a+.068,.61),(a-.068,.61)],.767,.707,.022,ivory,True,0)
panel('Bench',[(-.876,-.656),(.797,-.656),(.797,.656),(-.876,.656)],1.414,.089,.026,ivory,True,0)

# The neck is a single thick shaped board. The lacquer crest is set into its top.
neck=[(-.359,1.419),(-.973,1.42),(-1.13,1.54),(-1.188,1.84),(-1.065,2.18),
      (-1.131,2.266),(-1.206,2.255),(-1.278,2.144),(-1.334,1.926),(-1.378,1.874),
      (-1.676,1.905),(-1.72,1.96),(-1.724,2.153),(-1.851,2.437),(-1.81,2.65),
      (-1.724,2.763),(-1.548,2.834),(-1.28,2.833),(-.965,2.736),(-.71,2.543),
      (-.505,2.262),(-.419,1.837)]
panel('Bowed neck',neck,0,.291,.046,smooth=3)
mane=[(-1.839,2.616),(-1.731,2.749),(-1.549,2.81),(-1.28,2.807),(-.977,2.713),
      (-.707,2.523),(-.523,2.249),(-.414,1.816),(-.354,1.832),(-.401,2.107),
      (-.346,2.218),(-.4,2.239),(-.484,2.499),(-.67,2.579),(-.607,2.691),
      (-.724,2.679),(-.924,2.834),(-1.164,2.84),(-1.191,2.967),(-1.282,2.911),
      (-1.534,2.951),(-1.618,2.86),(-1.747,2.803),(-1.815,2.691),(-1.885,2.661)]
panel('Red scalloped mane',mane,0,.239,.03,red)
# Transverse guards with rounded lobes
for x in (-.357,.584):
    profile=[(-.558,1.441),(-.546,1.744),(-.674,1.809),(-.678,1.937),
             (-.587,1.971),(-.46,1.935),(-.256,1.873),(.151,1.888),(.483,1.966),
             (.629,1.958),(.673,1.851),(.523,1.738),(.526,1.441)]
    if x>0:profile=[(u,h+.124*min(1,(h-1.44)*2)) for u,h in profile]
    ob=panel('Seat guard',profile,0,.08,.03)
    ob.rotation_euler.z=pi/2
    ob.location.x=x
    if x>0:
        ob.rotation_mode='ZYX'
        ob.rotation_euler.y=.205
        ob.location.x-=.296
panel('Tail support',[(.587,1.676),(.69,1.755),(.88,1.671),(.884,1.282),
                     (1.043,1.083),(.902,1.055),(.724,1.183),(.593,1.381)],0,.235,.036)


def fabric(name,n,m,surface,material,thick):
    verts=[xyz(*surface(i/n,j/m)) for i in range(n+1) for j in range(m+1)]
    faces=[]
    for i in range(n):
        for j in range(m):
            a=i*(m+1)+j
            faces.append((a,a+1,a+m+2,a+m+1))
    ob=finish(name,verts,faces,material)
    uv=ob.data.uv_layers.new(name='Weave')
    for l in ob.data.loops:
        i,j=divmod(l.vertex_index,m+1)
        uv.data[l.index].uv=(i/n,j/m)
    for f in ob.data.polygons:f.use_smooth=True
    ob.modifiers.new('Backing','SOLIDIFY').thickness=thick
    bevel=ob.modifiers.new('Folded hem','BEVEL')
    bevel.width=.004
    bevel.segments=3
    return ob

# The cloth turns over a soft edge, above an inset strip with old snaps.
def cushion(u,v):
    a,t=2*u-1,2*v-1
    edge=abs(t)**10
    x=.132+.437*a*(1-.091*edge)
    h=1.515+.048*(1-a*a)+.019*(1-t*t)-edge*(.178-.142*a*a)
    for q in (-.47,.066,.602):
        h-=(.009+.002*cos(t*8))*exp(-((a-q)/.026)**2)
    h+=.0017*sin(28*a+4*t)*cos(13*t)+edge*.002*sin(a*31)
    return x,h,.782*t*(1-.053*a**14)

pad=fabric('Upholstered seat',140,152,cushion,linen,.021)
pad.modifiers['Folded hem'].width=.009
# Follow all four sides in order, with a common arc length for the rope twist.
border=[]
for u in np.linspace(0,1,141)[:-1]:border.append(cushion(u,1))
for v in np.linspace(1,0,153)[:-1]:border.append(cushion(1,v))
for u in np.linspace(1,0,141)[:-1]:border.append(cushion(u,0))
for v in np.linspace(0,1,153)[:-1]:border.append(cushion(0,v))
p=np.array(border)
for _ in range(5):
    p=(np.roll(p,1,axis=0)+2*p+np.roll(p,-1,axis=0))/4
p=np.vstack([p,p[0]])
lengths=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]
lengths/=lengths[-1]
def along(t):
    return np.array([np.interp(t%1,lengths,col) for col in p.T])
def rim(t):
    x,h,z=along(t)
    dx,_,dz=along(t+.002)-along(t-.002)
    d=hypot(dx,dz)
    # Keep the lower piping clear of the board along the long sides.
    depth=.035+.026*min(1,max(0,(abs(z)-.65)/.115))
    return np.array([x,h-depth,z]),np.array([-dz/d,0,dx/d]),depth
def gusset(u,v):
    center,out,depth=rim(u)
    return center+np.array([0,(depth+.001)*(1-v),0])-out*(.011+.01*sin(v*pi))
gus=fabric('Recessed woven gusset',580,8,gusset,mat('Seafoam canvas',(.39,.56,.497),.9),.006)
for uv in gus.data.uv_layers.active.data:
    uv.uv.x*=5
    uv.uv.y*=.04
snap=mat('Antique snap',(.126,.081,.052),.42,.56)
for s in (-1,1):
    for u in np.linspace(.067,.933,8):
        x,h,z=cushion(u,(s+1)/2)
        ball('Cloth fastener',(x,h-.035,z-.017*s),(.02,.019,.008),snap)
        ring(x,h-.035,z-.010*s,.013,.0017,steel)
        for dx in (-.004,.004):
            ball('Button hole',(x+dx,h-.035,z-.009*s),(.0019,.002,.001),black)
# The silver threads fill each ply. Bake their cross-sections in the ply's UV
# frame so the normals follow the whole loop, including the rounded corners.
def silver_yarn():
    m=mat('Silver yarn',(.79,.812,.875),.31,.52)
    w,h=1024,256
    v,u=np.mgrid[:h,:w]
    a=2*pi*u/w
    b0=2*pi*v/h
    phase=56*a+.63*np.sin(11*a+2*b0)+.35*np.sin(23*a-3*b0)+.13*np.sin(9*b0+4*a)
    height=(.78*np.cos(phase)-.16*np.cos(2*phase)+.24*np.sin(17*a+2*b0)
            +.08*np.sin(109*a-b0)+np.random.default_rng(2116).normal(0,.038,a.shape))
    dx=(np.roll(height,1,1)-np.roll(height,-1,1))*.91
    dy=(np.roll(height,1,0)-np.roll(height,-1,0))*.63
    normals=np.stack([dx,dy,np.ones_like(dx)],axis=2)
    normals/=np.linalg.norm(normals,axis=2,keepdims=True)
    pixels=np.ones((h,w,4),dtype=np.float32)
    pixels[:,:,:3]=normals*.5+.5
    image=b.data.images.new('Silver yarn tangent normals',width=w,height=h,alpha=False)
    image.colorspace_settings.name='Non-Color'
    image.pixels.foreach_set(pixels.ravel())
    image.pack()
    nodes=m.node_tree.nodes
    tex=nodes.new('ShaderNodeTexImage')
    tex.image=image
    tex.location=(-650,0)
    normal=nodes.new('ShaderNodeNormalMap')
    normal.location=(-310,0)
    links=m.node_tree.links
    links.new(tex.outputs['Color'],normal.inputs['Color'])
    links.new(normal.outputs['Normal'],nodes['Principled BSDF'].inputs['Normal'])
    return m

def ply(path,j,material):
    def unit(v):
        return v/np.linalg.norm(v,axis=1,keepdims=True)
    axis=unit(np.roll(path,-1,axis=0)-np.roll(path,1,axis=0))
    side=unit(np.cross(axis,[0,1,0]))
    up=np.cross(side,axis)
    count=len(path)
    sides=24
    points=[]
    faces=[]
    for i,p in enumerate(path):
        for k in range(sides):
            angle=2*pi*k/sides
            r=.01048+.00017*sin(7*angle+2*pi*i*19/count+j)
            points.append(xyz(*(p+r*(cos(angle)*side[i]+sin(angle)*up[i]))))
            n=(i+1)%count
            q=(k+1)%sides
            faces.append((i*sides+k,i*sides+q,n*sides+q,n*sides+k))
    mesh=finish('Silver ply',points,faces,material).data
    uv=mesh.uv_layers.new(name='Filament direction')
    for f in mesh.polygons:
        f.use_smooth=True
        i,k=divmod(f.index,sides)
        for loop,(row,col) in zip(f.loop_indices,[(i,k),(i,k+1),(i+1,k+1),(i+1,k)]):
            uv.data[loop].uv=(col/sides-9*row/count+j*.21,96*row/count)
silver=silver_yarn()
samples=[rim(t) for t in np.linspace(0,1,1152,endpoint=False)]
for j in range(3):
    path=[]
    for i,(center,out,depth) in enumerate(samples):
        angle=2*pi*(i*48/1152+j/3)
        path.append(center+out*(.002+.0102*cos(angle))+np.array([0,.0102*sin(angle),0]))
    ply(np.array(path),j,silver)

# A cross section stores the centre and the vector to the cut edge.
# Interpolating the two together lets a loose band roll over and expose its lining.
def strap(name,sections,side=1,depth=.007):
    p=np.asarray(sections)
    def ribbon(u,v):
        t=u*(len(p)-1)
        i=min(int(t),len(p)-2)
        f=t-i
        a,b0,c,d=p[np.clip(np.arange(i-1,i+3),0,len(p)-1)]
        section=b0+.5*f*((c-a)+f*((2*a-5*b0+4*c-d)+f*(3*(b0-c)+d-a)))
        w=(2*v-1)*side*(-1 if name in ('Cheek leather','Folded ear') else 1)
        x,h,z=section[:3]+w*section[3:]
        z+=.0014*(1-w*w)*sin(11*u+3*v)
        return x,h,side*z
    obj=fabric(name,10*(len(p)-1),12,ribbon,hide,abs(depth))
    obj.data.materials.append(felt)
    mod=obj.modifiers['Backing']
    mod.material_offset=1
    mod.material_offset_rim=1
    obj.modifiers['Folded hem'].width=.0011
    length=np.linalg.norm(np.diff(p[:,:3],axis=0),axis=1).sum()
    width=2*np.linalg.norm(p[:,3:],axis=1).mean()
    for loop in obj.data.uv_layers.active.data:
        loop.uv.x*=length/.24
        loop.uv.y*=width/.24
    return obj

# A single continuous piece follows the rounded forehead and muzzle on both sides.
for name,sections in [
 ('Forehead band',[(-1.50,2.376,.157),(-1.68,2.428,.156),(-1.79,2.463,.155),
                   (-1.826,2.474,.148),(-1.844,2.478,.121),(-1.85,2.478,.074)]),
 ('Muzzle band',[(-1.555,2.042,.167),(-1.641,2.068,.164),(-1.689,2.083,.161),
                 (-1.719,2.09,.149),(-1.733,2.094,.12),(-1.735,2.094,.071)])]:
    pts=sections+[(sections[-1][0],sections[-1][1],0)]+[(x,h,-z) for x,h,z in reversed(sections)]
    strap(name,[(x,h,z,0,.037,0) for x,h,z in pts])

amber=mat('Amber resin',(1,.664,.041),.162)
honey=mat('Honey reflector',(.68,.415,.01),.31,.51)
for s in (-1,1):
    # High swept point and sloping lower corner of the pressed eye mount.
    panel('Swept eye surround',[(-1.721,2.247),(-1.732,2.316),(-1.705,2.396),
        (-1.693,2.354),(-1.649,2.329),(-1.564,2.288),(-1.573,2.211),
        (-1.60,2.134),(-1.613,2.159),(-1.698,2.21)],s*.155,.042,.013,ivory,smooth=2)
    x,h=-1.648,2.246
    cylinder('Honey backing',(x,h,s*.177),.007,.048,honey)
    ring(x,h,s*.183,.041,.011,amber)
    ball('Onyx pupil',(x,h,s*.187),(.034,.034,.015),black)
    panel('Comma nostril',[(-1.661,1.997),(-1.634,2.015),(-1.615,2.001),(-1.638,1.979),
          (-1.607,1.956),(-1.635,1.936),(-1.669,1.962)],s*.146,.009,.003,black)
    strap('Cheek leather',[(-1.512,2.409,.167,.041,.006,0),(-1.512,2.362,.168,.04,.006,0),
        (-1.535,2.205,.157,.04,.007,.001),(-1.553,2.045,.177,.041,.008,0),
        (-1.568,1.913,.156,.038,.006,0)],s)
    # The lifted strip starts flat at the upper ring, twists edge-on,
    # then curls back at the bit. The hidden side has a smaller loose loop.
    lift=.098 if s>0 else .065
    strap('Peeling cheek loop',[(-1.504,2.365,.162,.009,-.036,0),
        (-1.421,2.33,.168,.016,-.033,.004),(-1.347,2.284,.173+.22*lift,.019,-.027,.017),
        (-1.296,2.217,.17+.64*lift,.009,-.009,.036),
        (-1.302,2.119,.17+lift,-.019,-.002,.032),
        (-1.344,1.995,.165+lift,-.026,.004,.026)],s)
    strap('Turned noseband',[(-1.566,2.046,.166,.009,-.037,0),
        (-1.452,2.014,.165,.01,-.036,0),(-1.39,1.998,.18,.008,-.036,.006),
        (-1.337,1.967,.176+lift,.002,-.036,.009),
        (-1.318,1.954,.208+lift,.003,-.036,.006)],s)
    for xx,hh,zz in [(-1.511,2.346,.178),(-1.552,2.041,.187)]:
        ring(xx,hh,s*zz,.046,.006,steel)
        cylinder('Buckle backing',(xx,hh,s*(zz-.008)),.012,.043,hide)
    # Rolled leather flap. Its exposed underside doubles back into the fold.
    flap=strap('Folded ear',[(-1.81,2.654,.155,.04,.092,.014),
        (-1.795,2.615,.224,.053,.092,.002),(-1.693,2.562,.264,.046,.091,-.025),
        (-1.563,2.51,.265,.031,.084,-.055),(-1.451,2.481,.223,.018,.067,-.018),
        (-1.382,2.475,.184,.013,.055,.036)],s,.008)
    def lining(u,v):
        x=-1.826+.43*u+.023*v
        h=2.562-.115*u-.047*sin(pi*u)-v*(.062+.031*sin(pi*u))+.034*u**5
        z=.167+.069*sin(pi*u)+.024*v+.009*sin(7*u)*v
        return x,h,s*z
    fabric('Turned lining',54,12,lining,felt,.006*s)
b.ops.export_scene.gltf(filepath=str(root/'valentine/valentine.glb'),export_format='GLB',
                        export_yup=True,export_apply=True)
b.ops.wm.save_as_mainfile(filepath=str(art/'Valentine.blend'))
