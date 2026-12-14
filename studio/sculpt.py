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
gold=mat('Faded straw',(.83,.65,.22))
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
    oval((.771,2.874,.18*s),(.121,.192,.101),.42)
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
x,y,z=coords(shell)
def spot(a,d,h,w):return np.exp(-((x-a)/h)**2-((y-d)/w)**2)
color=np.tile([.96,.844,.685],(len(x),1))
def wash(t,c):
    f=t.clip(0,1)[:,None]
    color[:]=color*(1-f)+np.array(c)*f
wash(.75*spot(.501,2.511,.267,.45)+.86*spot(.376,1.23,.425,.274)+.95*spot(-.83,1.258,.364,.206)+.7*spot(-1.01,1.65,.172,.27),[.55,.197,.043])
wash(.85*spot(.043,1.609,.4,.44),[.052,.47,.64])
wash(spot(.718,2.972,.105,.136)*1.4,[.91,.033,.007])
wash(spot(1.138,2.493,.133,.097),[.15,.081,.038])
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
oval((-.298,1.967,0),(.632,.175,.455),-.09,aqua)
oval((-.725,2.029,0),(.217,.142,.385),-.25,aqua)
for s in (-1,1):
    oval((-.192,1.809,.396*s),(.406,.359,.111),-.33,aqua)
    oval((-.182,1.679,.419*s),(.272,.273,.099),-.22,aqua)
mold('Seat',.012)
for s in (-1,1):
    oval((-.518,1.741,.423*s),(.305,.18,.044),-.07,gold)
    line([(-.844,1.886,.36*s),(-.748,1.636,.452*s),(-.433,1.565,.464*s)],.017,trim)
    for i in range(4):
        line([(-.68+i*.039,1.644,.46*s),(-.72+i*.045,1.754,.464*s),(-.713+i*.049,1.797,.465*s)],.008,gold)
    for k in range(3):
        path=[]
        for j in range(25):
            a=.4+j*.31
            r=.158-j*.0058
            xx=-.198+(k-1)*.133+r*cos(a)*.64
            yy=1.702+(.122 if k==1 else 0)+r*sin(a)*.78
            path.append((xx,yy,s*(.519-.37*(xx+.192)**2-.34*(yy-1.717)**2)))
        line(path,.010,aqua)
    line([(-.521,1.843,.457*s),(-.421,1.591,.483*s),(-.18,1.448,.47*s),(.025,1.617,.486*s),(.125,1.86,.468*s)],.015,trim)
    oval((1.154,2.481,.258*s),(.097,.046,.021),-.55,black)
    # The same dark lacquer wraps all four feet, with a narrow coronet.
    for xx,yy,angle in [(.585,.744,.60),(-1.255,1.286,-.44)]:
        sign=1 if xx>0 else -1
        oval((xx,yy,.275*s),(.132,.103,.112),angle,black)
        oval((xx+sign*.077,yy+sign*.077*sin(angle),.275*s),(.032,.106,.113),angle,black)
    line([(1.189,1.996,.173*s),(1.331,1.991,.197*s),(1.47,1.96,.128*s,.2)],.009,wood)
    for d in (-.012,.012):
        line([(.362,2.346+d,.206*s),(.602,2.319+d,.332*s),(.944,2.281+d,.308*s),(1.146,2.235+d,.269*s),(1.345,2.176+d,.247*s),(1.462,2.211+d,.197*s),(1.534,2.247+d,.109*s),(1.548,2.255+d,0)],.023,aqua)
    line([(.749,2.82,.272*s),(.802,2.58,.343*s),(1.041,2.246,.291*s)],.033,aqua)
    oval((1.044,2.253,.3*s),(.052,.056,.019),0,trim)
    oval((1.044,2.253,.319*s),(.029,.031,.007),0,aqua)
    for xx,yy,zz in [(.637,2.662,.729),(-.748,1.444,.66),(.748,1.444,.66)]:
        line([(xx,yy,0),(xx,yy,zz*s)],.062,wood)
        oval((xx,yy,zz*s),(.062,.062,.008),0,wood)
        oval((xx,yy,(.336 if yy>2 else .459)*s),(.098,.098,.046),0,wood if yy>2 else black)
for xx,yy in [(-.661,2.161),(.007,2.096)]:
    oval((xx,yy,0),(.045,.019,.045),0,iron)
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
        vertex.co.z=y+.077*trunk*(1-keep)-.179*face-.048*neck
        vertex.co.x=x-.103*face-.053*neck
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
scene.render.resolution_x=880
scene.render.resolution_y=720
scene.render.resolution_percentage=100
scene.render.filepath=str(root/'artwork/studio-proof.png')
b.ops.wm.save_as_mainfile(filepath=str(root/'artwork/Bluebell.blend'))
b.ops.render.render(write_still=True)
