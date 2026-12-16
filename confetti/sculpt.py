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
cream=mat('Rose shell',(.877,.639,.733),.43)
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
    b.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=16,location=xyz(p))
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
def coords(o):
    a=np.empty(len(o.data.vertices)*3,'f')
    o.data.vertices.foreach_get('co',a)
    x,z,y=a.reshape(-1,3).T
    return x,y,abs(z)
# The pony's head is tucked in close, with a tall poll and a blunt chin.
oval((-.04,1.48,0),(1.03,.47,.45),-.05)
oval((-.78,1.58,0),(.48,.51,.463))
oval((.58,1.55,0),(.476,.52,.445),-.18)
oval((.615,2.04,0),(.354,.85,.315),-.305)
oval((.86,2.531,0),(.345,.536,.308),-.28)
oval((1.064,2.717,0),(.394,.38,.30),-.52)
oval((1.335,2.507,0),(.48,.21,.21),-.872)
oval((1.535,2.251,0),(.231,.164,.181),-.79)
oval((1.414,2.157,0),(.202,.109,.127),-1.11)
for s in [-1,1]:
    z=.278*s
    oval((1.13,2.556,.165*s),(.235,.217,.136),-.45)
    line([(.921,2.87,.14*s,1.3),(.998,3.085,.18*s), (1.066,3.228,.211*s,.09)],.096,cream)
    line([(1.198,2.761,.24*s,.25),(1.248,2.725,.271*s),(1.348,2.636,.228*s,.25)],.037,cream)
    oval((.678,1.435,z),(.323,.401,.171),-.14)
    oval((-.843,1.501,z),(.355,.433,.191),-.16)
    line([(.608,1.471,z,1.53),(.93,1.338,z,1.2),(1.33,1.229,z,1.1),
          (1.353,1.143,z,.95),(1.252,.831,z,.73),(1.218,.761,z,.92),
          (1.12,.725,z,.78)],.134,cream)
    oval((1.348,1.181,z),(.132,.147,.137),.22)
    oval((1.218,.761,z),(.123,.118,.131))
    line([(-.756,1.484,z,1.55),(-.593,1.18,z,1.12),(-.735,1.067,z,.86),
          (-1.098,.77,z,.75),(-1.155,.696,z,1.01),(-1.277,.634,z,.83)],.135,cream)
    oval((-.622,1.158,z),(.165,.171,.149),-.11)
    oval((-1.159,.69,z),(.135,.118,.135),-.33)
    line([(-.945,1.738,z,.25),(-1.025,1.507,.382*s),(-.829,1.273,.399*s,.17)],.032,cream)
# Molded waterfall tail with swept channels and a flipped tip.
for i in range(-3,4):
    z=.054*i
    line([(-1.063,1.763,z),(-1.327,1.947-.026*abs(i),z),
          (-1.511,1.771-.017*i,z*1.14),(-1.485,1.47-.017*i,z*.91,.88),
          (-1.414,1.253+.018*abs(i),z*.63,.64),(-1.32,1.301,z*.27,.12)],.096,cream)
shell=mold('Shell',.010)
a=np.array([v.co[:] for v in shell.data.vertices],dtype='f')
x,d,y=a.T
def field(u,v,r,h):return np.exp(-((x-u)/r)**2-((y-v)/h)**2)
a[:,1]+=np.sign(d)*np.clip((abs(d)-.09)/.08,0,1)*(
    -.074*field(1.679,2.187,.028,.054)+.009*field(1.699,2.197,.019,.069)-.023*field(1.275,2.659,.097,.064)
    +.017*field(1.257,2.718,.11,.048)-.016*field(.733,1.606,.072,.266))
# Follow the orbit, masseter and nasal plane, then split the neck,
# shoulder and flank into overlapping planes on both sides of the mold.
def ridge(u,v,slope,r,h):
    return field(u+slope*(y-v),v,r,h)
a[:,1]+=np.sign(d)*np.clip((abs(d)-.075)/.095,0,1)*(
    .025*ridge(1.196,2.56,-.57,.074,.147)
    -.028*ridge(1.315,2.49,-.78,.057,.144)
    +.016*ridge(1.408,2.49,-.83,.063,.157)
    -.017*field(1.257,2.663,.067,.047)
    +.015*ridge(1.262,2.732,-1.05,.088,.044)
    +.029*ridge(.725,2.16,.39,.077,.362)
    -.03*ridge(.607,2.14,.375,.067,.351)
    -.021*ridge(.883,2.18,.229,.047,.251)
    +.032*ridge(.59,1.55,-.39,.136,.248)
    -.03*ridge(.413,1.521,-.453,.063,.199)
    +.021*ridge(.83,1.49,-.291,.085,.24)
    -.037*field(-.37,1.34,.206,.229)
    +.039*ridge(-.846,1.561,-.384,.156,.292)
    -.031*ridge(-.65,1.567,-.427,.063,.227)
    -.022*ridge(1.30,.972,.308,.126,.105)
    -.019*ridge(-.929,.907,1.158,.19,.113))
y+=.105*field(-.307,1.026,.347,.19)-.025*field(1.541,2.404,.119,.078)
shell.data.vertices.foreach_set('co',a.ravel())
shell.data.update()
# Cut through the casting across both cheeks, rounding the lip returns.
cut=oval((1.534,2.075,0),(.157,.029,.32),-1.12)
b.context.view_layer.objects.active=shell
mod=shell.modifiers.new('Lip opening','BOOLEAN')
mod.operation='DIFFERENCE'
mod.object=cut
b.ops.object.modifier_apply(modifier=mod.name)
b.data.objects.remove(cut,do_unlink=True)
mod=shell.modifiers.new('Lip roll','BEVEL')
mod.width=.002
mod.segments=3
mod.angle_limit=.79
mod.use_clamp_overlap=True
b.ops.object.modifier_apply(modifier=mod.name)
shell.data.update()
def surface(x,y):
    ok,p,n,_=shell.ray_cast((x,-1,y),(0,1,0))
    if not ok:raise ValueError((x,y))
    return -p.y
def raised(points,s,r,m):
    line([(x,y,s*(surface(x,y)+r*.25)) for x,y in points],r,m)
for s in (-1,1):
    raised([(1.04,2.982),(1.103,2.746),(1.195,2.535),(1.35,2.342),(1.397,2.246)],s,.013,cream)
    raised([(1.404,2.218),(1.472,2.311),(1.538,2.407)],s,.013,cream)
    raised([(.302,1.741),(.485,1.698),(.785,1.732),(.978,1.681)],s,.024,cream)
    for x,y,r in [(.46,1.797,.035),(.668,1.816,.064),(.839,1.812,.029)]:
        oval((x,y,s*surface(x,y)),(r,r,r*.65))
join('Harness')
# Seat with a dropped skirt and raised cantle
oval((-.298,1.967,0),(.632,.196,.455),-.09,cream)
oval((-.696,2.026,0),(.203,.127,.365),-.25,cream)
for s in (-1,1):
    oval((-.235,1.72,.407*s),(.487,.211,.074),-.12)
seat=mold('Seat',.01)
for v in seat.data.vertices:
    x,d,y=v.co
    v.co.z-=.138*math.exp(-((x+.214)/.318)**2)*max(0,min(1,(y-1.74)/.39))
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
    # Broad blanket, crescent seat and one long molded fender.
    flap([(-.676,1.854),(-.545,1.977),(.151,1.947),(.297,1.709),
          (.247,1.512),(-.132,1.427),(-.535,1.438),(-.633,1.548)],s*.424,.038)
    flap([(-.614,1.889),(-.524,1.982),(.171,1.968),(.215,1.77),
          (.063,1.646),(-.306,1.582),(-.549,1.667)],s*.46,.036)
    flap([(-.561,1.94),(-.382,1.928),(-.146,1.892),(.153,2.045),
          (.254,1.889),(.192,1.773),(.073,1.742),(-.137,1.671),
          (-.379,1.708)],s*.498,.042)
    flap([(.127,1.772),(.186,1.661),(.198,1.337),(.163,1.251),
          (-.031,1.274),(-.067,1.44),(-.047,1.681)],s*.503,.043)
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
    v.co.y=math.copysign(abs(d)-.27*excess+blend*(bow-.88*fall+ripple),d)
leather.data.update()
onyx=mat('Patent black',(.009,.007,.012),.22)
rose=mat('Worn rose',(.63,.333,.325),.61)
ivory=mat('Eye enamel',(.87,.88,.91),.23)
violet=mat('Amethyst',(.238,.051,.321),.18,.28)
for s in [-1,1]:
    for x,h,ang in [(1.067,.724,-1.39),(-1.32,.596,.93)]:
        b.ops.mesh.primitive_cone_add(vertices=32,radius1=.139,radius2=.114,depth=.178,
                location=xyz((x,h,.278*s)),rotation=(0,-ang,0))
        ob=finish(b.context.object,onyx)
        mod=ob.modifiers.new('Rounded shoe','BEVEL')
        mod.width=.018
        mod.segments=4
    eye=surface(1.275,2.66)
    oval((1.275,2.66,s*(eye+.012)),(.079,.061,.036),-.37,ivory)
    oval((1.292,2.657,s*(eye+.044)),(.024,.041,.014),-.14,onyx)
    oval((1.303,2.675,s*(eye+.058)),(.009,.011,.004),0,ivory)
    upper=[]
    lower=[]
    liner=[]
    for j in range(17):
        t=j/16
        u=1.183+.177*t
        arch=sin(pi*t)**.78
        v=2.696-.038*t+.039*arch
        h=2.696-.038*t-.077*arch
        depth=max(surface(u,v)+.014,eye+.044-.014*t)
        low=max(surface(u,h)+.009,eye+.033-.012*t)
        upper.append((u,v,s*depth,.22+.85*arch))
        lower.append((u,h,s*low,.23+.73*arch))
        liner.append((u,v+.014*arch,s*(depth+.014),1.18-.93*t))
        if j in (0,2,4,6,8):
            line([(u,v+.014*arch,s*(depth+.014)),(u-.023,v+.026,s*(depth+.019)),(u-.068+.046*t,v+.043+.024*t,s*(depth+.024),.16)],.005,onyx)
        if j in (2,4,6):
            line([(u,h,s*(low+.008)),(u-.021,h-.011,s*(low+.014)),(u-.043,h-.009,s*(low+.016),.16)],.004,onyx)
    line(upper,.019,cream)
    line(lower,.009,cream)
    line(liner,.006,onyx)
    line([(u,h,s*(abs(d)+.009),1-j/9) for j,(u,h,d,r) in enumerate(lower[:9])],.005,onyx)
    oval((1.61,2.283,s*surface(1.61,2.283)),(.039,.025,.009),-.84,violet)
    if s==1:
        for i in range(4):
            b.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=10)
            gem=finish(b.context.object,violet)
            ok,p,n,_=shell.ray_cast((2,0,2.84-i*.061),(-1,0,0))
            gem.location=p
            gem.scale=(.028,.033,.037)

    for edge in [[(1.493,2.248),(1.519,2.229),(1.517,2.209),(1.55,2.184),(1.562,2.161),(1.593,2.147),(1.605,2.151),(1.625,2.161)],[(1.517,2.209),(1.536,2.215),(1.542,2.23)],[(1.467,2.236),(1.449,2.219),(1.433,2.226),(1.419,2.202)]]:
        raised(edge,s,.0036,cream)
    line([(1.032,2.861,.222*s),(1.032,2.861,.634*s)],.063,cream)
    oval((1.032,2.861,.636*s),(.062,.062,.011),0,rose)
    line([(.81,1.43,.307*s),(.81,1.43,.762*s)],.054,cream)
    line([(-.81,1.43,.307*s),(-.81,1.43,.762*s)],.054,cream)
join('Fittings')
# Crinkled leaf appliques, each rim sampled on the actual curved shell.
import random
rng=random.Random(2116)
gold=mat('Leaf',(.95,.55,.105),.29,.9)
for s in [-1,1]:
    for x,y,r in [(.669,2.12,.077),(.897,2.254,.058),(.883,2.012,.039),
                  (-.64,1.862,.048),(-.606,1.738,.053),(-.825,1.768,.041),
                  (-.947,1.589,.074),(-.759,1.527,.066),(-1.12,1.398,.047),(-.54,1.564,.034)]:
        if s>0:
            x+=rng.uniform(-.021,.021)
            y+=rng.uniform(-.024,.024)
            r*=rng.uniform(.87,1.09)
        points=[xyz((x,y,s*(surface(x,y)+.009)))]
        faces=[]
        n=24
        rim=[rng.uniform(.78,1.14) for _ in range(n)]
        for j in range(1,7):
            for k in range(n):
                t=2*pi*k/n
                u=x+r*cos(t)*rim[k]*j/6
                v=y+r*sin(t)*rim[k]*j/6
                points.append(xyz((u,v,s*(surface(u,v)+.008+rng.uniform(-.003,.003)+(.005 if j==5 else 0)))))
                i=1+(j-1)*n+k
                l=1+(j-1)*n+(k+1)%n
                face=(0,i,l) if j==1 else (i-n,i,l,l-n)
                faces.append(face if s>0 else face[::-1])
        mesh=b.data.meshes.new('Foil')
        mesh.from_pydata(points,[],faces)
        ob=b.data.objects.new('Spangle',mesh)
        scene.collection.objects.link(ob)
        mesh.materials.append(gold)
join('Leaf')
for s in [-1,1]:
    for x,y in [(.824,2.168),(.603,2.242),(-.88,1.37),(-1.044,1.726),(-.696,1.449)]:
        pts=[]
        for j in range(9):
            u=x+j*.013
            v=y+.033*sin(j*.32)+rng.uniform(-.006,.006)
            pts.append((u,v,s*(surface(u,v)+.001)))
        line(pts,.0012,rose)
join('Craquelure')
b.ops.export_scene.gltf(filepath=str(root/'artwork/Confetti.glb'),export_format='GLB',export_yup=True)
b.ops.wm.save_as_mainfile(filepath=str(root/'artwork/Confetti.blend'))
