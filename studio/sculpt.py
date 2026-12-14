"""Blender 4.4 background build. Design coordinates are X forward, Y up, Z near."""
import bpy as b, math, numpy as np
from pathlib import Path
from mathutils import Vector
from math import cos,sin,pi
root=Path(__file__).resolve().parent.parent
b.ops.wm.read_factory_settings(use_empty=True)
(root/'artwork').mkdir(exist_ok=True)
scene=b.context.scene
def mat(name,color,rough=.42,metal=0):
    m=b.data.materials.new(name)
    m.use_nodes=True
    shader=m.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=(*color,1)
    shader.inputs['Roughness'].default_value=rough
    shader.inputs['Metallic'].default_value=metal
    return m
cream=mat('Aged vinyl',(.91,.75,.56),.245)
aqua=mat('Pool blue',(.035,.431,.71),.265)
trim=mat('Piping',(.16,.65,.81))
iron=mat('Nickel',(.56,.53,.46),.3,.86)
black=mat('Bakelite',(.021,.014,.009),.31)
wood=mat('Beech',(.63,.39,.18),.56)
gold=mat('Buttercup cloth',(.93,.726,.238),.78)
red=mat('Vermilion',(.61,.039,.012))
blue=mat('Enamel',(.009,.285,.72),.19,.19)
def xyz(p):return Vector((p[0],-p[2],p[1]))
def finish(o,m):
    o.data.materials.append(m)
    for f in o.data.polygons:f.use_smooth=True
    return o
def oval(p,r,angle=0,m=cream):
    b.ops.mesh.primitive_uv_sphere_add(segments=36,ring_count=24,location=xyz(p))
    o=b.context.object
    o.scale=(r[0],r[2],r[1])
    o.rotation_euler.y=-angle
    return finish(o,m)
def line(points,r,m):
    curve=b.data.curves.new('Profile','CURVE')
    curve.dimensions='3D'
    curve.resolution_u=6
    curve.bevel_depth=r
    curve.bevel_resolution=3
    curve.use_fill_caps=True
    s=curve.splines.new('BEZIER')
    s.bezier_points.add(len(points)-1)
    for v,p in zip(s.bezier_points,points):
        v.co=xyz(p)
        v.handle_left_type=v.handle_right_type='AUTO'
        v.radius=p[3] if len(p)>3 else 1
    o=b.data.objects.new('Trim',curve)
    scene.collection.objects.link(o)
    curve.materials.append(m)
    return o
def join(name):
    b.ops.object.select_all(action='DESELECT')
    objects=[o for o in scene.objects if o.type in ('CURVE','MESH') and not o.get('done')]
    for o in objects:o.select_set(True)
    b.context.view_layer.objects.active=objects[0]
    b.ops.object.convert(target='MESH')
    b.ops.object.join()
    o=b.context.object
    o.name=name
    b.ops.object.transform_apply(location=True,rotation=True,scale=True)
    o['done']=True
    return o
def mold(name,res):
    o=join(name)
    o.data.remesh_voxel_size=res
    b.ops.object.voxel_remesh()
    mod=o.modifiers.new('Rounded casting','SMOOTH')
    mod.factor=1.0
    mod.iterations=18
    b.ops.object.modifier_apply(modifier=mod.name)
    for f in o.data.polygons:f.use_smooth=True
    return o
# Continuous shell including the bowed neck, tucked legs and molded tail
oval((-.07,1.5,0),(1.05,.482,.445),-.07)
oval((-.754,1.61,0),(.493,.506,.465))
oval((.47,1.56,0),(.466,.491,.451))
oval((.536,1.982,0),(.379,.756,.357),-.265)
oval((.671,2.359,0),(.34,.474,.32),-.13)
oval((.885,2.576,0),(.451,.389,.341),-.285)
oval((1.155,2.388,0),(.477,.264,.268),-.856)
oval((1.407,2.085,0),(.223,.187,.239),-.5)
oval((1.285,1.997,0),(.209,.112,.182),-.38)
for s in (-1,1):
    z=.275*s
    oval((.845,2.448,.161*s),(.27,.27,.164),-.5)
    oval((.767,2.833,.221*s),(.14,.151,.089),.54)
    oval((.558,1.744,.264*s),(.193,.337,.139),-.51)
    oval((.65,1.492,.291*s),(.312,.147,.149),.16)
    # Shoulder, upper arm, flexed knee, tapering cannon and fetlock.
    oval((.455,1.454,z),(.256,.373,.175),.57)
    oval((.811,1.314,z),(.419,.145,.151),.093)
    oval((1.142,1.333,z),(.157,.147,.142),-.19)
    oval((.977,1.118,z),(.317,.097,.096),.87)
    oval((.788,.899,z),(.129,.104,.103),.75)
    oval((.676,.805,z),(.162,.084,.089),.6)
    oval((-.75,1.483,z),(.296,.397,.173),.42)
    oval((-.798,1.222,z),(.335,.135,.127),.31)
    oval((-1.078,1.20,z),(.229,.091,.096),-.44)
for i in range(-2,3):
    z=i*.064
    oval((-1.182,1.939,z),(.284,.188,.091),-.34)
    oval((-1.384,1.783,z),(.131,.285,.093),-.18)
    oval((-1.453,1.563,z),(.101,.17,.074),-.33)
    oval((.486,2.57,z),(.155,.394,.083),-.62)
    oval((.324,2.279,z),(.107,.3,.081),-.24)
shell=mold('Pony',.011)
# Press two rounded dimples into the muzzle. Use the tangent radius to
# preserve a smooth lip around the recessed red paint.
def nostril(x,y,z):
    dx,dz=x-1.535,z-.185
    return ((.82*dx-.572*dz)/.059)**2+((y-2.092)/.057)**2
for v in shell.data.vertices:
    x,z,y=v.co
    if x<1.409 or abs(z)<.08 or abs(y-2.092)>.112:continue
    q=nostril(x,y,abs(z))
    depth=.053*math.exp(-1.56*q)-.006*math.exp(-8*(q-1)**2)
    v.co.x-=.572*depth
    v.co.y-=math.copysign(1,z)*.82*depth
shell.data.update()
# Airbrushed shading and faded markings in object space, carried into glTF.
def paint(o,colors):
    attr=o.data.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='POINT')
    attr.data.foreach_set('color',np.column_stack([colors,np.ones(len(colors))]).astype('f').ravel())
    m=o.data.materials[0]
    tree=m.node_tree
    v=tree.nodes.new('ShaderNodeVertexColor')
    v.layer_name='Color'
    tree.links.new(v.outputs['Color'],tree.nodes.get('Principled BSDF').inputs['Base Color'])
def coords(o):
    a=np.empty(len(o.data.vertices)*3,'f')
    o.data.vertices.foreach_get('co',a)
    x,z,y=a.reshape(-1,3).T
    return x,y,abs(z)
# Shape both sides in the casting itself so the eyelid catches light at grazing angles.
x,y,z=coords(shell)
def spot(a,d,h,w):return np.exp(-((x-a)/h)**2-((y-d)/w)**2)
u=(x-1.126)*.961-(y-2.49)*.277
v=(x-1.126)*.277+(y-2.49)*.961
def relief(u,v,w,h):
    return np.exp(-(u/w)**2-(v/h)**2)
span=np.clip(1-(u/.137)**2,0,1)
upper=.061*span
lower=-.052*span
mask=np.exp(-(u/.136)**6)
socket=relief(u,v,.18,.123)
side=np.clip((z-.09)/.09,0,1)
depth=-.042*socket+.039*relief(u,v,.098,.058)
depth+=mask*(.043*np.exp(-((v-upper-.015)/.029)**2)
             +.019*np.exp(-((v-lower+.013)/.022)**2)
             -.009*np.exp(-((v-upper-.062)/.017)**2))
depth+=.027*relief(u+.016,v-.108,.146,.066)
# Hollow ear with a rolled outer rim. A soft groove separates the jaw and upper lip.
ear=((x-.75)+.38*(y-2.901))**2/.077**2+((y-2.901)/.101)**2
earside=np.clip((z-.193)/.07,0,1)
depth+=earside*(-.044*np.exp(-ear*1.35)+.018*np.exp(-((ear-1.2)/.67)**2))
mouth=y-(1.996-.117*(x-1.21)-.014*np.sin((x-1.2)*10))
crease=relief(x-1.329,mouth,.151,.014)
depth+=.028*spot(.944,2.357,.126,.097)-.024*crease+.014*relief(x-1.323,mouth+.032,.14,.021)
# Arched neck, scapula and an undercut at the folded front leg.
shoulder=y-(1.51+.35*(x-.563)+.43*(x-.563)**2)
depth+=.024*relief(x-.52,shoulder-.091,.296,.135)-.013*relief(x-.53,shoulder,.236,.048)
depth+=.021*relief(x-.511-.32*(y-1.85),y-1.9,.112,.256)
depth-=.014*relief(x-.735,y-1.245-.23*(x-.735),.207,.02)
verts=np.empty(len(x)*3,'f')
shell.data.vertices.foreach_get('co',verts)
verts=verts.reshape(-1,3)
verts[:,1]+=np.sign(verts[:,1])*depth*side
# Taper the nasal bridge, retain the flared nostril end.
verts[:,1]*=1-.108*spot(1.304,2.298,.139,.129)
shell.data.vertices.foreach_set('co',verts.ravel())
shell.data.update()
color=np.tile([.96,.844,.685],(len(x),1))
def wash(t,c):
    f=t.clip(0,1)[:,None]
    color[:]=color*(1-f)+np.array(c)*f
wash(.75*spot(.501,2.511,.267,.45)+.86*spot(.376,1.23,.425,.274)+.95*spot(-.83,1.258,.364,.206)+.7*spot(-1.01,1.65,.172,.27),[.55,.197,.043])
wash(.85*spot(.043,1.609,.4,.44),[.052,.47,.64])
wash(np.exp(-ear*.64)*1.65*earside,[.78,.039,.012])
wash(.48*crease,[.19,.048,.018])
wash(.36*relief(x-.53,shoulder,.22,.041),[.69,.288,.065])
wash(1.22*socket*side,[.074,.033,.012])
aperture=np.clip((np.minimum(upper-v,v-lower)+.01)/.017,0,1)
wash(aperture*side*np.clip(span*6,0,1),[.002,.0015,.001])
wash(1.16*spot(.606,1.319,.19,.124)+.72*spot(1.105,1.25,.141,.067)+.73*spot(.79,.903,.119,.051),[.65,.185,.025])
wash(1.18*spot(-1.119,1.20,.118,.105),[.58,.172,.031])
# Painted shadows follow the knee crease and the narrow lower leg.
wash(1.18*spot(.79,1.29,.26,.102)+.94*spot(1.143,1.232,.149,.065)+.91*spot(.82,.941,.106,.073),[.57,.143,.013])
wash(.78*spot(-1.087,1.211,.115,.08),[.52,.138,.018])
q=nostril(x,y,z)
wash(np.clip(1.65-q,0,1)*(x>1.409)*(z>.08),[.83,.022,.004])
wash(.78*np.exp(-q*3)*(x>1.409)*(z>.08),[.068,.004,.002])
wash(.55*spot(.719,.81,.115,.116)+.8*spot(-1.29,1.257,.123,.15),[.149,.098,.072])
# Deposit grime in concave molding seams and vary the yellowed finish.
mesh=shell.data
edges=np.empty(len(mesh.edges)*2,'i')
mesh.edges.foreach_get('vertices',edges)
a,d=edges.reshape(-1,2).T
source=np.concatenate([a,d])
dest=np.concatenate([d,a])
norm=np.empty(len(x)*3,'f')
mesh.vertices.foreach_get('normal',norm)
pos=np.stack((x,-z,y),axis=1)
norm=norm.reshape(-1,3)
norm[:,1]=-abs(norm[:,1])
val=np.sum((pos[dest]-pos[source])*norm[source],axis=1)
cavity=np.bincount(source,weights=val)/np.maximum(1,np.bincount(source))
wash(np.clip(cavity*340,0,.53),[.19,.083,.024])
wash(.039*(1+np.sin(13*x+np.cos(24*y))*np.cos(z*39+y*3)),[.54,.203,.059])
color*=np.random.default_rng(26).uniform(.91,1,(len(x),1))
paint(shell,color)
# Seat with a dropped skirt and raised cantle
oval((-.298,1.967,0),(.632,.196,.455),-.09,aqua)
oval((-.725,2.049,0),(.236,.168,.385),-.25,aqua)
for s in (-1,1):
    oval((-.192,1.809,.396*s),(.406,.359,.111),-.33,aqua)
    oval((-.182,1.679,.419*s),(.272,.273,.099),-.22,aqua)
seat=mold('Seat',.01)
def skirt_depth(x,y):
    ok,point,_,_=seat.ray_cast((x,-1,y),(0,1,0))
    return abs(point.y) if ok else .45
# A single bound blanket wraps over the back. Its straight lower hems
# sit below the saddle and the blue skirt covers the middle of each hem.
def blanket(u,v):
    x=-.779+.994*u
    t=abs(v)
    y=2.064-.485*t**2-.045*u
    z=.461*sin(v*pi*.51)
    # Ease the corners over the rump without rounding off the square edge.
    z*=1-.075*u+.021*cos(2*pi*u)
    # Conform the rear corner to the haunch before adding the binding.
    if x<-.42:
        ok,hit,_,_=shell.ray_cast((x,-z,3),(0,0,-1))
        if ok and t<.62:
            y=max(y,hit.z+.019)
        ok,hit,_,_=shell.ray_cast((x,-1,y),(0,1,0))
        if ok and t>=.62:
            width=abs(hit.y)+.022
            z=math.copysign(max(abs(z),width),z)
    return (x,y,z)
nx,nv=36,48
padverts=[xyz(blanket(i/nx,2*j/nv-1)) for i in range(nx+1) for j in range(nv+1)]
faces=[]
for i in range(nx):
    for j in range(nv):
        k=i*(nv+1)+j
        faces.append((k,k+1,k+nv+2,k+nv+1))
padmesh=b.data.meshes.new('Woven saddle blanket')
padmesh.from_pydata(padverts,[],faces)
pad=b.data.objects.new('Blanket',padmesh)
scene.collection.objects.link(pad)
finish(pad,gold)
thickness=pad.modifiers.new('Cloth thickness','SOLIDIFY')
thickness.thickness=.021
thickness.offset=0
hem=pad.modifiers.new('Soft hem','BEVEL')
hem.width=.007
hem.segments=3
for end in (0,1):
    line([blanket(end,j/16) for j in range(-16,17)],.014,trim)
for s in (-1,1):
    line([blanket(i/18,s) for i in range(19)],.014,trim)
    # Follow the skirt surface with nested molded scrolls and a double welt.
    def emboss(points,r):
        line([(x,y,s*(skirt_depth(x,y)-r*.32)) for x,y in points],r,aqua)
    for k in (-1,1):
        for band in range(3):
            path=[]
            for j in range(32):
                a=-pi*.52+j*.26
                r=.122-.016*band-j*.00245
                path.append((-.192+k*(.101+r*cos(a)),1.73+r*sin(a)+.048*k))
            emboss(path,.0065)
    for band in range(3):
        emboss([(-.39,1.85+band*.02),(-.34,1.883+band*.02),(-.26,1.853+band*.02),
                (-.207,1.802+band*.02),(-.182,1.789+band*.02),(-.104,1.91+band*.02),(-.028,1.925+band*.02)],.007)
    for inset in (0,.024):
        emboss([(-.498+inset,1.848),(-.394+inset,1.611),(-.18,1.455+inset),(.015-inset,1.611),(.119-inset,1.871)],.009)
    # The same dark lacquer wraps all four feet, with a narrow coronet.
    for xx,yy,angle in [(.585,.744,.60),(-1.255,1.286,-.44)]:
        sign=1 if xx>0 else -1
        oval((xx,yy,.275*s),(.132,.103,.112),angle,black)
        oval((xx+sign*.077,yy+sign*.077*sin(angle),.275*s),(.032,.106,.113),angle,black)

    def strap(points,r):
        # Fit each molded ridge to the head, even at the cheek hollow.
        path=[]
        for x0,y0 in points:
            ok,hit,_,_=shell.ray_cast((x0,-1,y0),(0,1,0))
            if ok:path.append((x0,y0,s*(abs(hit.y)+.005)))
        if path[-1][0]>1.4:
            _,hit,_,_=shell.ray_cast((2,0,path[-1][1]),(-1,0,0))
            path.append((hit.x+.004,path[-1][1],0))
            # Close the collar across the back of the neck.
            y0=path[0][1]
            for offset in (.15,.08,0):
                ok,hit,_,_=shell.ray_cast((-1,-offset,y0),(1,0,0))
                if ok:path.insert(0,(hit.x-.004,y0,s*offset))
        else:
            x0,y0,z0=path[0]
            path.insert(0,(x0,y0+.025,z0*.81,.6))
        line(path,r,aqua)
    for d in (-.012,.012):
        strap([(.301,2.357+d),(.394,2.348+d),(.591,2.327+d),(.8,2.306+d),
               (.944,2.281+d),(1.04,2.246+d),(1.146,2.235+d),
               (1.281,2.197+d),(1.345,2.176+d),(1.444,2.204+d),
               (1.5,2.228+d),(1.538,2.251+d)],.022)
    strap([(.719,2.821),(.752,2.708),(.802,2.58),(.917,2.41),(1.041,2.246)],.029)
    _,junction,_,_=shell.ray_cast((1.044,-1,2.253),(0,1,0))
    oval((1.044,2.253,(abs(junction.y)+.022)*s),(.052,.056,.019),0,trim)
    oval((1.044,2.253,(abs(junction.y)+.041)*s),(.029,.031,.007),0,aqua)
    for xx,yy,zz in [(.637,2.662,.729),(-.748,1.444,.66),(.748,1.444,.66)]:
        line([(xx,yy,0),(xx,yy,zz*s)],.062,wood)
        oval((xx,yy,zz*s),(.062,.062,.008),0,wood)
        if yy>2:
            oval((xx,yy,.336*s),(.098,.098,.046),0,wood)
for xx in (-.661,.007):
    _,hit,_,_=seat.ray_cast((xx,0,3),(0,0,-1))
    yy=hit.z+.005
    oval((xx,yy,0),(.045,.024,.045),0,iron)
join('Details')
# Keep the tack on the shell as the neck narrows and the face bows.
def smooth(t):
    t=max(0,min(1,t))
    return t*t*(3-2*t)
for name in ('Details','Seat','Pony'):
    mesh=b.data.objects[name].data
    for vertex in mesh.vertices:
        x,z,y=vertex.co
        neck=smooth((y-1.84)/.52)*smooth((x-.04)/.4)
        trunk=smooth((y-1.22)/.23)*(1-smooth((y-1.82)/.45))
        face=smooth((x-.78)/.72)*smooth((y-1.69)/.25)
        # Keep wooden axles at the original C++ spring endpoints.
        keep=smooth((abs(z)-.45)/.18)
        vertex.co.y=z*(1-(.19+.055*neck)*(1-keep))
        # Dish the seat across and along its length, carrying the rivets
        # and underlying back with it to avoid exposed cream through the seat.
        bowl=math.exp(-((x+.247)/.325)**2-(z/.365)**2)
        dish=(.238*bowl-.064*math.exp(-((x-.105)/.15)**2-(z/.35)**2))*smooth((y-1.56)/.43)
        # Shorten along the bridge, then nod about the poll. Preserve the
        # mouth and nostril rims by moving the tip almost rigidly.
        head=smooth((x-.53)/.48)*smooth((y-1.66)/.28)
        bridge=smooth((x-.98)/.51)
        forward=x-.103*face-.053*neck
        up=y-dish+.077*trunk*(1-keep)-.179*face-.048*neck
        # Ease the compression around the orbit to retain the oblique eyelid.
        orbit=math.exp(-((x-1.124)/.199)**2-((y-2.49)/.142)**2)
        vertex.co.x=forward+head*(.208*(y-2.56)-.132*bridge-.023)+.44*(x-1.124)*orbit
        vertex.co.z-=.069*smooth((y-2.52)/.49)*smooth((x-.36)/.33)

        vertex.co.z=up+head*(-.086-.118*(x-1.1)+.184*bridge)

    mesh.update()

for s in (-1,1):
    a=s*1.78
    # Two straight spans meet at a short radiused outward bend.
    rail=line([(a,.054,-.92),(a,1.57,-.92),(a,1.763,-.875),
               (a+.035*s,1.835,-.736),(a+.302*s,1.835,-.048),
               (a+.312*s,1.835,0),(a+.302*s,1.835,.048),
               (a+.035*s,1.835,.736),(a,1.763,.875),(a,1.57,.92),(a,.054,.92)],.049,blue)
    for j in (1,3,4,6,7,9):
        v=rail.data.splines[0].bezier_points[j]
        if j in (1,4,7): v.handle_left_type='VECTOR'
        else: v.handle_right_type='VECTOR'
    line([(-1.78,.242,.92*s),(-1.725,.083,.92*s),(-1.53,.054,.92*s),(1.53,.054,.92*s),(1.725,.083,.92*s),(1.78,.242,.92*s)],.054,blue)
    for t in (-1,1):
        for h in (.206,.815,1.136,1.444):
            # Washer, shank and polished domed head point along the horse.
            oval((a+.049,h,t*.92),(.009,.038,.038),0,black)
            oval((a+.069,h,t*.92),(.029,.024,.024),0,iron)
            oval((a+.096,h,t*.92),(.014,.029,.029),0,iron)
            line([(a+.109,h-.012,t*.92),(a+.109,h+.012,t*.92)],.0025,black)
        line([(a,1.444,t*.92),(a-s*.087,1.444,t*.92)],.025,iron)
join('Stand')
b.ops.export_scene.gltf(filepath=str(root/'public/studio/bluebell.glb'),export_format='GLB',export_yup=True,export_vertex_color='ACTIVE')
# Static proof only. The web version poses its springs dynamically.
for i in (-1,1):
    for s in (-1,1):
        path=[]
        for j in range(353):
            t=j/352
            r=.052*min(1,t*28,(1-t)*28)
            ang=88*pi*t
            path.append((i*(1.78-1.032*t),1.444+r*sin(ang),s*(.92-.26*t)+r*cos(ang)))
        line(path,.011,iron)
join('Proof coils')
scene.world=b.data.worlds.new('Fill')
scene.world.color=(.29,.33,.42)
b.ops.mesh.primitive_plane_add(size=200)
finish(b.context.object,mat('Dust',(.15,.142,.14),.95))
b.ops.object.light_add(type='AREA',location=(-2,-4,7))
light=b.context.object
light.data.energy=925
light.data.shape='DISK'
light.data.size=3
light.rotation_euler=(Vector((0,0,1.4))-light.location).to_track_quat('-Z','Y').to_euler()
b.ops.object.camera_add(location=(6.3,-5.4,4.69))
scene.camera=b.context.object
scene.camera.rotation_euler=(Vector((0,0,1.54))-scene.camera.location).to_track_quat('-Z','Y').to_euler()
scene.camera.data.lens=46
scene.render.engine='CYCLES'
scene.cycles.samples=12
scene.render.resolution_x=1240
scene.render.resolution_y=980
scene.render.resolution_percentage=100
scene.render.filepath=str(root/'artwork/studio-proof.png')
b.ops.wm.save_as_mainfile(filepath=str(root/'artwork/Bluebell.blend'))
b.ops.render.render(write_still=True)

for label,location,target,lens in [
    ('profile',(0,-6,2.25),(0,0,1.97),61),
    ('face',(3.22,-3.21,3.01),(.697,0,2.24),69),
    ('seat',(.48,-2.86,4.15),(-.29,0,1.833),65)]:
    scene.camera.location=location
    scene.camera.rotation_euler=(Vector(target)-scene.camera.location).to_track_quat('-Z','Y').to_euler()
    scene.camera.data.lens=lens
    scene.render.resolution_x=800
    scene.render.resolution_y=620
    scene.render.filepath=str(root/f'artwork/{label}.png')
    b.ops.render.render(write_still=True)
