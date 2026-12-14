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
cream=mat('Aged vinyl',(.91,.75,.56))
aqua=mat('Pool blue',(.068,.48,.69),.36)
trim=mat('Piping',(.16,.65,.81))
iron=mat('Nickel',(.56,.53,.46),.3,.86)
black=mat('Bakelite',(.021,.014,.009),.31)
wood=mat('Beech',(.63,.39,.18),.56)
gold=mat('Faded straw',(.83,.65,.22))
red=mat('Vermilion',(.61,.039,.012))
blue=mat('Enamel',(.012,.265,.59),.27,.19)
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
    oval((.45,1.39,z),(.337,.441,.212),.68)
    oval((.813,1.262,z),(.455,.181,.173),-.04)
    oval((1.09,1.214,z),(.186,.181,.165))
    oval((.913,1.018,z),(.351,.121,.122),.77)
    oval((.674,.804,z),(.182,.114,.117),.58)
    oval((-.75,1.477,z),(.334,.444,.218),.42)
    oval((-.777,1.222,z),(.376,.154,.145),.34)
    oval((-1.12,1.196,z),(.26,.112,.113),-.41)
for i in range(-2,3):
    z=i*.064
    oval((-1.182,1.939,z),(.284,.188,.091),-.34)
    oval((-1.384,1.783,z),(.131,.285,.093),-.18)
    oval((-1.453,1.563,z),(.101,.17,.074),-.33)
    oval((.486,2.57,z),(.155,.394,.083),-.62)
    oval((.324,2.279,z),(.107,.3,.081),-.24)
shell=mold('Pony',.014)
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
wash(spot(1.50,2.097,.103,.081),[.86,.079,.024])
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
    oval((1.511,2.102,.191*s),(.049,.042,.026),-.49,red)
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
for s in (-1,1):
    a=s*1.78
    line([(a,.054,-.92),(a,1.48,-.92),(a,1.738,-.882),(a,1.833,-.74),(a-.154*s,1.864,0),(a,1.833,.74),(a,1.738,.882),(a,1.48,.92),(a,.054,.92)],.054,blue)
    line([(-1.78,.242,.92*s),(-1.725,.083,.92*s),(-1.53,.054,.92*s),(1.53,.054,.92*s),(1.725,.083,.92*s),(1.78,.242,.92*s)],.054,blue)
    for t in (-1,1):
        for h in (.375,.848,1.242,1.444):
            oval((a,h,t*.968),(.034,.035,.023),0,black)
            oval((a,h,t*.981),(.024,.024,.02),0,iron)
        line([(a,.64,t*.92),(a,.723,t*.92)],.059,black)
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
scene.camera.data.lens=49
scene.render.engine='CYCLES'
scene.cycles.samples=12
scene.render.resolution_x=880
scene.render.resolution_y=720
scene.render.resolution_percentage=100
scene.render.filepath=str(root/'artwork/studio-proof.png')
b.ops.wm.save_as_mainfile(filepath=str(root/'artwork/Bluebell.blend'))
b.ops.render.render(write_still=True)
