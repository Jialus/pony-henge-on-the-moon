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
cream=mat('White jade',(.85,.796,.7),.246)
shader=cream.node_tree.nodes['Principled BSDF']
shader.inputs['Coat Weight'].default_value=.18
shader.inputs['Subsurface Weight'].default_value=.075
shader.inputs['Subsurface Scale'].default_value=.052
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
    curve.bevel_resolution=6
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
def coords(o):
    a=np.empty(len(o.data.vertices)*3,'f')
    o.data.vertices.foreach_get('co',a)
    x,z,y=a.reshape(-1,3).T
    return x,y,abs(z)
oval((-.07,1.44,0),(1.05,.482,.445),-.07)
oval((-.754,1.61,0),(.493,.506,.465))
oval((.47,1.56,0),(.466,.491,.451))
oval((.536,1.982,0),(.379,.756,.357),-.265)
oval((.671,2.359,0),(.34,.474,.32),-.13)
oval((.885,2.576,0),(.451,.389,.341),-.285)

def loft(name, sections, exponent=.78):
    # Rounded rectangular sections along X. The bottom and top profiles are
    # independent, so the lip can turn up while the jaw continues down.
    vertices,faces=[],[]
    n=48
    def power(t):
        return math.copysign(abs(t)**exponent,t)
    for j,(a,base,cap,width) in enumerate(sections):
        for i in range(n):
            t=2*pi*i/n
            vertices.append(xyz((a,(base+cap+(cap-base)*power(cos(t)))/2,width*power(sin(t)))))
            if j:
                k=(j-1)*n+i
                l=(j-1)*n+(i+1)%n
                faces.append((k,l,l+n,k+n))
    faces.extend([list(reversed(range(n))),list(range(len(vertices)-n,len(vertices)))])
    mesh=b.data.meshes.new(name)
    mesh.from_pydata(vertices,[],faces)
    mesh.update()
    ob=b.data.objects.new(name,mesh)
    scene.collection.objects.link(ob)
    finish(ob,cream)

# The upper lip folds over a smaller, set-back chin. Their volumes
# overlap before remeshing so the mouth reads as a crease, not a cutout.
loft('Nasal bridge and rolled lip',[
    (1.00,2.27,2.787,.273),(1.205,2.224,2.693,.26),
    (1.358,2.148,2.542,.222),(1.493,2.079,2.423,.187),
    (1.565,2.048,2.364,.178),(1.633,2.015,2.325,.188),
    (1.711,1.997,2.296,.196),(1.781,1.997,2.274,.191),
    (1.833,2.011,2.268,.159),(1.862,2.031,2.265,.128),
    (1.872,2.077,2.248,.102),(1.881,2.148,2.205,.065)],.73)
loft('Lower lip and inset chin',[
    (.963,2.201,2.469,.188),(1.109,2.15,2.384,.207),
    (1.238,2.092,2.296,.194),(1.341,2.067,2.224,.176),
    (1.424,2.035,2.163,.159),(1.48,1.988,2.123,.143),
    (1.544,1.939,2.089,.14),(1.608,1.899,2.065,.134),
    (1.644,1.894,2.049,.124),(1.687,1.907,2.04,.105),
    (1.717,1.935,2.033,.081),(1.736,1.98,2.029,.047)],.82)
for s in (-1,1):
    z=.283*s
    oval((1.01,2.419,.158*s),(.291,.219,.164),-.31)
    oval((.49,1.47,z),(.317,.472,.184),.4)
    oval((-.77,1.486,z),(.345,.438,.175),.37)
    # Triceps, knee, flat cannon, fetlock and flared hoof.
    line([(.55,1.35,z,1.56),(.871,1.163,z,1.31),(1.211,.989,z,1.03),
          (1.188,.889,z,.85),(1.037,.612,z,.61),(.997,.538,z,.83),(.873,.506,z,.68)],.12,cream)
    oval((.881,1.21,z+.041*s),(.352,.128,.105),-.435)
    oval((1.207,.965,z),(.118,.139,.131),.235)
    oval((1.107,.757,z-.046*s),(.068,.195,.052),-.476)
    line([(-.712,1.441,z,1.82),(-.963,1.147,z,1.27),(-1.374,1.09,z,1.01),
          (-1.352,.983,z,.85),(-1.182,.691,z,.62),(-1.204,.572,z,.85)],.119,cream)
    oval((-1.038,1.19,z),(.334,.119,.12),-.21)
    oval((-1.374,1.079,z),(.113,.122,.116),.12)
    oval((-1.198,.684,z),(.111,.104,.106),-.17)
    oval((.751,1.597,z),(.152,.316,.131),.246)
    oval((-.877,1.482,z+.026*s),(.212,.372,.161),-.43)
    line([(.472,2.319,.293*s,.15),(.475,1.923,.379*s),(.71,1.572,.39*s,.1)],.05,cream)
# Combed waves on crest and curled tail
for i in range(-3,4):
    z=.056*i
    line([(-1.02,1.782,z),(-1.271,2.18-.03*abs(i),z),(-1.54,2.004-.038*i,z),
          (-1.719,1.959-.036*i,z*.67),(-1.802,2.041,z*.41,.22)],.101,cream)
    line([(.046,1.94,z,.42),(.28,2.354,z),(.421,2.802,z),(.665,2.968-.024*abs(i),z),
          (.835,2.978-.029*abs(i),z,.72)],.104,cream)

# One swept forelock, returning over the brow. A wide turned edge folds
# into a second lower curl, with a shallow parting between the two.
line([(.554,2.876,.04,.53),(.716,3.012,.015,.94),(.884,3.055,-.032),
      (1.037,3.009,-.069,.82),(1.124,2.913,-.058,.51),
      (1.192,2.859,.04,.16)],.155,cream)
line([(.667,2.826,-.17,.24),(.784,2.996,-.19,.74),
      (.917,3.072,-.169), (1.018,3.026,-.122,.91),
      (1.09,2.947,-.046,.62)],.103,cream)
line([(.749,2.963,-.208,.19),(.966,2.916,-.19,.83),
      (1.088,2.854,-.085), (1.204,2.847,.074,.85),
      (1.247,2.801,.15,.13)],.072,cream)
line([(.658,2.904,.138,.46),(.876,3.05,.114), (1.007,2.991,.159,.86),
      (1.137,2.885,.162,.26)],.109,cream)
for j in range(9):
    h=2.069+.083*j
    a=.18+.36*(h-2.069)
    for s in (-1,1):
        line([(a-.105,h+.03,0),(a-.03,h+.012,.217*s),(a+.16,h-.128,.255*s,.1)],.059,cream)
# Sweep a low continuous fringe into the parting on the front of the crest.
line([(.827,3.017,.063,.72),(1.008,2.991,.069,.97),(1.102,2.927,.056,.88),
      (1.16,2.884,-.032,.78),(1.167,2.845,-.142,.16)],.107,cream)
shell=mold('Cast',.0095)
x,y,z=coords(shell)
def spot(a,d,h,w):return np.exp(-((x-a)/h)**2-((y-d)/w)**2)
u=(x-1.143)*.961-(y-2.56)*.277
v=(x-1.143)*.277+(y-2.56)*.961
def relief(u,v,w,h):
    return np.exp(-(u/w)**2-(v/h)**2)
span=np.clip(1-(u/.137)**2,0,1)
upper=.061*span
lower=-.052*span
mask=np.exp(-(u/.136)**6)
socket=relief(u,v,.18,.123)
side=np.clip((z-.09)/.09,0,1)
# Model the orbital arch and cheek planes before the lid folds.
depth=-.041*relief(u,v,.215,.15)+.063*relief(u,v,.122,.078)
depth+=.064*relief(u+.012,v-.104,.192,.084)
depth+=mask*(.033*relief(u,v-upper-.009,.154,.039)
             +.019*relief(u,v-lower+.013,.125,.027)
             -.018*relief(u,v-upper-.064,.162,.021))
depth+=.042*relief(u+.046,v+.139,.193,.066)
depth-=.032*relief(x-1.296,y-2.375+.57*(x-1.296),.204,.064)
depth+=.022*relief(x-1.354,y-2.458+.60*(x-1.354),.201,.06)
depth+=.029*relief(x-1.012,y-2.299+.32*(x-1.012),.162,.068)
depth-=.017*relief(x-.716,y-1.561+.859*(x-.716),.18,.052)
depth+=.027*relief(x-.783,y-1.301+.53*(x-.783),.254,.073)
depth-=.018*relief(x+.892,y-1.421-.69*(x+.892),.206,.036)
depth+=.018*relief(x-1.127,y-.771-1.9*(x-1.127),.119,.032)
# The nostril is a shallow scoop with its strongest crease on the
# cheek side. Its front edge fades into the plane of the muzzle.
nx,ny=x-1.686,y-2.134
q=((nx-.21*ny)/.048)**2+(ny/.056)**2
depth-=.027*np.exp(-1.42*q)
depth+=.004*np.exp(-((q-1.22)/.67)**2)*np.clip(.54-9*nx,0,1)
depth+=.012*relief(nx-.004,ny-.062+.14*nx,.071,.041)
depth-=.011*relief(x-1.588,y-2.206+.94*(x-1.588),.089,.044)
depth+=.013*relief(x-1.54,y-2.148+.66*(x-1.54),.121,.032)
# Taper the crease as it curls up at the corner and rolls under the lip.
lip=1.949+2.62*(x-1.665)**2
lipmask=np.exp(-((x-1.608)/.126)**6)
depth-=.010*lipmask*np.exp(-((y-lip)/.012)**2)
depth+=.005*lipmask*np.exp(-((y-lip+.024)/.019)**2)
verts=np.array([v.co[:] for v in shell.data.vertices],dtype='f')
verts[:,1]+=np.sign(verts[:,1])*depth*np.maximum(side,np.clip((z-.026)/.075,0,1)*lipmask)
# Gentle centre furrow on the upper lip with a fuller rim on either side.
front=np.clip((x-1.797)/.07,0,1)
verts[:,0]+=front*(.006*relief(z-.084,y-2.16,.057,.098)-.006*relief(z,y-2.159,.034,.096))
verts[:,2]+=front*(.009*np.exp(-((z-.088)/.049)**2)-.007*np.exp(-(z/.04)**2))
shell.data.vertices.foreach_set('co',verts.ravel())
shell.data.update()
oxide=mat('Dowel patina',(.054,.018,.006),.76)
for s in (-1,1):
    # Follow the cheek across the jaw to the noseband.
    pts=[]
    guide=[(.84,2.785),(.872,2.592),(.939,2.444),(1.11,2.299),
           (1.285,2.232),(1.377,2.157),(1.437,2.106)]
    for start,end in zip(guide,guide[1:]):
        for t in np.linspace(0,1,8,endpoint=False):
            a,h=np.array(start)*(1-t)+np.array(end)*t
            ok,hit,_,_=shell.ray_cast((a,-1,h),(0,1,0))
            if ok:pts.append((a,h,s*(abs(hit.y)-.005-.007*np.clip((a-1.18)/.3,0,1))))
    bridge=[]
    for t in np.linspace(-.28,pi/2,27):
        origin=Vector((1.565,-s*.45*cos(t),2.184+.45*sin(t)))
        direction=Vector((.32*sin(t),s*cos(t),-sin(t)))
        ok,hit,_,_=shell.ray_cast(origin,direction)
        if ok:bridge.append((hit.x,-0.004+hit.z,-hit.y))
    line(pts+[(1.436,2.105,.165*s)],.012,cream)
    line([(a,h,d*.966,.12+.88*min(1,i/12)) for i,(a,h,d) in enumerate(bridge)],.009,cream)
    # Bell shaped feet, with a rolled coronet.
    for a,h,angle in [(.863,.504,-1.274),(-1.231,.529,.38)]:
        b.ops.mesh.primitive_cone_add(vertices=48,radius1=.112,radius2=.087,depth=.183,
                                      location=xyz((a,h,.283*s)),rotation=(0,-angle,0))
        hoof=b.context.object
        finish(hoof,cream)
        bevel=hoof.modifiers.new('Rounded toe','BEVEL')
        bevel.width=.024
        bevel.segments=5
join('Bridle and feet')
# Seat with a dropped skirt and raised cantle
oval((-.298,1.967,0),(.632,.196,.455),-.09,cream)
oval((-.725,2.049,0),(.236,.168,.385),-.25,cream)
for s in (-1,1):
    oval((-.235,1.72,.407*s),(.554,.281,.084),-.12)
seat=mold('Seat',.01)
for v in seat.data.vertices:
    x,d,y=v.co
    v.co.z-=.112*math.exp(-((x+.214)/.318)**2)*max(0,min(1,(y-1.74)/.39))
seat.data.update()

# Build the saddle as overlapping moulded panels, retaining the steps between layers.
def flap(points,z,thick):
    path=b.data.curves.new('Rolled border','CURVE')
    path.dimensions='2D'
    path.resolution_u=10
    path.fill_mode='BOTH'
    path.extrude=thick
    path.bevel_depth=.018
    path.bevel_resolution=5
    spline=path.splines.new('BEZIER')
    spline.bezier_points.add(len(points)-1)
    spline.use_cyclic_u=True
    for bp,(a,h) in zip(spline.bezier_points,points):
        bp.co=(a,h,0)
        bp.handle_left_type=bp.handle_right_type='AUTO'
    ob=b.data.objects.new('Skirt',path)
    scene.collection.objects.link(ob)
    ob.location.y=-z
    ob.rotation_euler.x=pi/2
    path.materials.append(cream)
for s in (-1,1):
    flap([(-.814,1.602),(-.736,1.865),(-.201,1.901),(.194,1.732),
          (.154,1.437),(-.302,1.475),(-.731,1.527)],s*.434,.036)
    flap([(-.706,1.711),(-.658,1.889),(-.212,1.964),(.238,1.839),
          (.148,1.568),(-.275,1.62),(-.628,1.658)],s*.474,.031)
    flap([(-.215,1.642),(-.032,1.678),(.011,1.286),(-.065,1.211),(-.21,1.245)],s*.469,.028)
    flap([(.058,1.923),(.222,1.971),(.217,1.414),(.124,1.382)],s*.48,.029)
    flap([(-.481,1.854),(-.397,1.946),(-.15,2.007),(.099,1.923),
          (.045,1.709),(-.082,1.538),(-.302,1.589)],s*.514,.041)
seat['done']=False
leather=mold('Embossed skirts',.008)
for v in leather.data.vertices:
    a,d,h=v.co
    # Skirts roll in at the withers and hug the underside of the barrel.
    fall=.82*max(0,h-1.726)**2+.35*max(0,1.518-h)**2
    bow=.014*math.exp(-((a+.19)/.31)**2-((h-1.76)/.181)**2)
    # Compress just the material standing proud of the horse. Ease the lower
    # corners into the barrel while keeping the rolled edges legible.
    base=.421-.20*max(0,1.55-h)**2
    excess=max(0,abs(d)-base)
    blend=min(1,max(0,(abs(d)-.275)/.14))
    ripple=.0045*sin(15*a+6*h)*cos(11*h-4*a)
    v.co.y=math.copysign(abs(d)-.46*excess+blend*(bow-.64*fall+ripple),d)
leather.data.update()
# Lathed dowel with stepped shoulders, end button and scored ferrule.
wood=mat('Worn dowel',(.36,.147,.065),.5)
for s in (-1,1):
    for a,d,r,m in [(.221,.382,.064,wood),(.361,.394,.069,oxide),
                    (.388,.583,.06,wood),(.581,.606,.059,oxide),(.604,.649,.054,wood)]:
        line([(.731,2.672,a*s),(.731,2.672,d*s)],r,m)
    oval((.731,2.672,.646*s),(.054,.054,.015),0,wood)
    oval((.731,2.672,.661*s),(.027,.026,.003),0,oxide)
    # Folded dark keeper with a recessed, oxidised cross-head fastener.
    b.ops.mesh.primitive_cube_add(location=xyz((1.432,2.106,.169*s)))
    keeper=b.context.object
    keeper.scale=(.036,.023,.029)
    b.ops.object.transform_apply(location=False,rotation=False,scale=True)
    keeper.rotation_euler.y=.29
    keeper.data.materials.append(mat('Keeper',(.013,.009,.007),.51))
    bevel=keeper.modifiers.new('Radiused corners','BEVEL')
    bevel.width=.009
    bevel.segments=4
    oval((1.449,2.102,.192*s),(.022,.022,.009),0,oxide)
    oval((1.449,2.102,.198*s),(.017,.017,.008),0,mat('Rust',(.108,.038,.011),.78,.26))
    for da,dh in [(.009,.004),(-.004,.009)]:
        line([(1.449-da,2.102-dh,.205*s),(1.449+da,2.102+dh,.205*s)],.0028,oxide)
join('Tooling')
b.ops.export_scene.gltf(filepath=str(root/'jade/pearl.glb'),export_format='GLB',export_yup=True)
b.ops.wm.save_as_mainfile(filepath=str(root/'artwork/Pearl.blend'))
