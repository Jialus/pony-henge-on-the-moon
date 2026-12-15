"""Build Chestnut in Blender 4.4. Design space is X forward, Y up, Z near."""
from pathlib import Path
from math import cos, sin, sqrt, pi, hypot
import bpy as b
import numpy as np
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
art = root / 'artwork'
art.mkdir(exist_ok=True)
b.ops.wm.read_factory_settings(use_empty=True)
scene = b.context.scene
rng = np.random.default_rng(2763)


def pine():
    """Flat-sawn pine. Vary ring spacing, compress fibres around knots, then age the finish."""
    w, h = 3072, 2560
    y, x = np.mgrid[0:h, 0:w].astype('f') / w * 5.5

    def noise(nx, ny):
        grid = rng.standard_normal((ny+1, nx+1), dtype='f')
        def stretch(a, n):
            p = np.arange(n, dtype='f') * (len(a)-1) / n
            i = p.astype('i')
            t = (p-i).astype('f')[:,None]
            return a[i] + (a[i+1]-a[i])*t*t*(3-2*t)
        return stretch(stretch(grid.T, w).T, h)

    grain = y + .022*noise(5, 6) + .004*noise(14, 18) + .0008*noise(42, 42)
    knots = np.zeros_like(x)
    for u, v, r in [(4.14,2.26,.038), (1.28,.78,.061), (2.21,2.81,.039),
                    (3.37,1.27,.025), (.61,2.23,.071), (4.86,.34,.032),
                    (2.65,1.59,.024), (3.01,.46,.04), (1.56,1.72,.018)]:
        dx, dy = (x-u)/r, (y-v)/r
        d = np.sqrt(.66*dx**2 + (dy+.23*dx)**2)
        grain -= .93*r*dy*np.exp(-.056*dx**2-.18*dy**2)
        knots += np.exp(-d*d*.83)*(.58+.13*np.cos(15*d)) + .055*np.exp(-d*.65)*np.sin(16*d)
    phase = 64*grain + .31*np.sin(54*grain) + .12*np.sin(175*grain) + .046*noise(96,240)
    late = (.5+.5*np.cos(2*pi*phase))**5
    fibres = noise(108,1500)
    age = noise(24,34)
    pores = rng.standard_normal((h,w), dtype='f')
    tone = (1-.235*late-.066*np.sin(phase*6.28)-knots+.044*fibres+.027*pores
            +.055*age+.076*noise(7,13)+.04*noise(10,190))
    # Broken hairline scratches and small bleached flecks in the shellac.
    for i in range(1500):
        a, c = rng.integers(0,w),rng.integers(0,h)
        n = rng.integers(3,68)
        t = np.arange(n)
        track = c+(t*rng.normal(0,.28)).astype(int)
        tone[track%h,(a+t)%w] += rng.normal(.09,.17)*rng.random(n)
    chips = np.clip((noise(320,420)+.38*pores-2.42)*.68,0,.85)
    rgb = np.stack([.756*tone, .381*tone+.013*age, .129*tone],axis=-1)
    # The final strip is reserved for the sun-bleached runners. Abrasion collects
    # along the ground and where the two projecting ends were dragged around.
    u = np.abs(x-2.75)
    v = y-3.78
    edge = v-(6-np.sqrt(36-u*u))
    exposure = np.clip((u-1.73)*1.55,0,.76) + .22*np.exp(-np.abs(edge)*20)
    loss = np.clip(exposure+.28*noise(52,80)+.16*noise(260,480)+.14*pores-.32,0,1)
    chips = np.where(v>-.06, np.maximum(chips,loss), chips)
    rgb = rgb*(1-chips[:,:,None])+chips[:,:,None]*[.96,.79,.56]
    rgba = np.ones((h,w,4),dtype='f')
    rgba[:,:,:3] = np.clip(rgb,0,1)
    # Store the sRGB values directly, then reopen as an sRGB image for both renderers.
    source = b.data.images.new('Pine master',width=w,height=h,alpha=False)
    source.colorspace_settings.name = 'Non-Color'
    source.pixels.foreach_set(rgba.ravel())
    source.filepath_raw = str(art/'quarter-inch-pine.jpg')
    source.file_format = 'JPEG'
    scene.render.image_settings.quality = 96
    source.save()
    tex = b.data.images.load(source.filepath_raw)
    tex.pack()
    b.data.images.remove(source)
    return tex


texture = pine()


def material(name, color, rough=.34, wood=False):
    m = b.data.materials.new(name)
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    shader = nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*(color or (1,1,1)),1)
    shader.inputs['Roughness'].default_value = rough
    if wood:
        image = nodes.new('ShaderNodeTexImage')
        image.image = texture
        image.location = (-680,320)
        bump = nodes.new('ShaderNodeBump')
        bump.location = (-340,-220)
        bump.inputs['Strength'].default_value = .19
        bump.inputs['Distance'].default_value = .002
        links.new(image.outputs['Color'],bump.inputs['Height'])
        links.new(bump.outputs['Normal'],shader.inputs['Normal'])
        links.new(image.outputs['Color'],shader.inputs['Base Color'])
        shader.inputs['Coat Weight'].default_value = .32
        shader.inputs['Coat Roughness'].default_value = .21
    return m


varnish = material('Honey shellac', (), .275, True)
rail = material('Worn pine', (), .46, True)
ink = material('Lampblack',(.021,.009,.006))
sienna = material('Burnt sienna',(.28,.046,.008))
milk = material('Buttermilk',(.99,.83,.48))
aqua = material('Duck egg',(.038,.58,.65))
peg = material('Beech plugs',(.49,.23,.077),.46)
iron = material('Tarnished nail',(.069,.05,.036),.49)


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


def panel(name, outline, z, thickness, radius, cut, mat=varnish, horizontal=False, smooth=2):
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
    def project(x,y,h):
        a,v,d = (x,y,h-z) if horizontal else (x,h,-y-z)
        # Slightly oblique slice through the growth rings, continuing around the edges.
        if name=='Cross brace':
            a,v = v,a
        return (cut[0]+a+.54*d,cut[1]+v+.28*d+.52*d*d)
    ob = finish(name,vertices,faces,mat,project)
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

# Trace the profile in the broadside photograph, correcting for camera roll.
def xy(x,y):
    return ((x-925)/360, 2.84-(y-2070)/350+.00031*(x-1240))


def trace(points):
    return [xy(*p) for p in points]


mane = [(1040,2490),(1013,2302),(1030,2274),(1076,2284),(1062,2198),
        (1098,2169),(1136,2211),(1120,2160),(1150,2135),(1194,2150),
        (1156,2090),(1191,2064),(1245,2072),(1264,2110),(1304,2054),
        (1317,2054),(1340,2106),(1388,2061),(1427,2069),(1440,2103),
        (1385,2124),(1439,2117),(1444,2140),(1388,2155),(1438,2169),
        (1460,2208),(1520,2194),(1564,2213),(1610,2186),(1674,2209),
        (1683,2257),(1707,2283),(1699,2316),(1654,2327),(1591,2315),
        (1520,2333),(1595,2362),(1653,2363),(1674,2369),(1662,2398),
        (1598,2426),(1550,2413),(1500,2431),(1456,2409),(1404,2429),
        (1336,2400),(1324,2545),(1088,2564)]
head_cut = (2.71,-.075)
panel('Scroll-sawn head and mane',trace(mane),0,.30,.043,head_cut,smooth=3)
# Individual saw kerfs between squared teeth. The slot between the jaws stays open.
for j in range(4):
    x = 1541+j*28
    y = 2331+1.2*j
    panel('Upper incisor',trace([(x,2302),(x+26,2302),(x+26,y),(x,y-1)]),
          0,.254,.004,head_cut,smooth=1)
for j in range(4):
    x = 1545+j*23
    y = 2341+2.0*j
    panel('Lower incisor',trace([(x,y-1),(x+21,y),(x+21,2377),(x,2377)]),
          0,.254,.004,head_cut,smooth=1)


def daub(name, outline, s, paint, lift):
    # Thin, flush layers of paint on both faces of the head.
    p = soften(trace(outline),3)
    vertices = [xyz(x,y,s*(.1504+lift*.00043)) for x,y in p]
    ob = finish(name,vertices,[list(range(len(p)))],paint)
    if ob.data.polygons[0].normal.y*s>0:
        ob.data.flip_normals()


def oval(x,y,w,h,slant=.0):
    return [(x+w*cos(t)+slant*sin(t),y+h*sin(t)) for t in np.arange(32)*pi/16]


for s in (-1,1):
    daub('Ivory crescent',oval(1375,2230,24,32,8),s,milk,0)
    daub('Turquoise iris',oval(1376,2224,23,26,9),s,aqua,1)
    daub('Pupil',oval(1382,2229,6.1,6.5),s,ink,2)
    daub('Catchlight',oval(1381,2226,5.4,4.5),s,milk,3)
    daub('Lash',[(1336,2251),(1328,2227),(1342,2209),(1364,2195),(1361,2173),
                 (1372,2194),(1365,2201),(1346,2210),(1335,2231)],s,ink,1)
    daub('Brow',[(1317,2212),(1323,2176),(1344,2173),(1330,2185)],s,sienna,1)
    daub('Smile',[(1431,2291),(1444,2306),(1448,2301),(1444,2309),(1463,2332),
                  (1494,2338),(1520,2331),(1562,2323),(1537,2336),(1503,2340),
                  (1478,2340),(1455,2328),(1440,2308)],s,ink,1)
    daub('Nostril',[(1580,2241),(1587,2220),(1603,2211),(1611,2229),(1604,2220),
                    (1594,2226),(1590,2240)],s,ink,1)
    daub('Forelock curl',[(1350,2138),(1362,2129),(1376,2095),(1390,2102),
                          (1386,2118),(1396,2123),(1385,2139),(1391,2121),
                          (1377,2120),(1384,2105),(1374,2112),(1364,2137)],s,sienna,1)
    daub('Mane flourish',[(1224,2151),(1230,2200),(1214,2219),(1174,2205),
                          (1201,2229),(1186,2238),(1214,2253),(1224,2297),
                          (1203,2331),(1165,2326),(1121,2299),(1099,2321),
                          (1111,2356),(1093,2339),(1095,2303),(1125,2285),
                          (1177,2312),(1203,2308),(1210,2263),(1174,2241),
                          (1195,2229),(1161,2214),(1172,2197),(1214,2214)],s,sienna,1)


def dowel(name,x,h,z,r,length,mat):
    b.ops.mesh.primitive_cylinder_add(vertices=48,radius=r,depth=length,
                                      location=xyz(x,h,z),rotation=(pi/2,0,0))
    ob = b.context.object
    ob.name = name
    ob.data.materials.append(mat)
    bevel = ob.modifiers.new('Soft ends','BEVEL')
    bevel.width = min(.009,length*.22)
    bevel.segments = 4
    for f in ob.data.polygons:
        f.use_smooth = len(f.vertices)==4
    if mat==varnish:
        uv = ob.data.uv_layers.active
        for loop in ob.data.loops:
            a,c,d = ob.data.vertices[loop.vertex_index].co
            uv.data[loop.index].uv = ((d+.3*a+1.7)/5.5,(a+.55*c+.4)/4.58333)


handle_x, handle_h = xy(1237,2139)
dowel('Through handle',handle_x,handle_h,0,.034,1.37,varnish)
for s in (-1,1):
    dowel('Socket',handle_x,handle_h,s*.15,.041,.004,sienna)

body = [(-1.33,1.18),(-1.22,1.60),(-1.10,1.78),(-.87,1.86),(.09,1.86),
        (.22,1.96),(.42,2.05),(.46,1.804),(.62,1.94),(.72,1.89),
        (.83,1.69),(.94,1.81),(1.055,1.75),(1.11,1.35),(1.00,.911),
        (.70,.837),(.23,.925),(-.28,.825),(-.97,.861),(-1.30,1.015)]
panel('Centre block',[(-1.18,1.31),(-1.05,1.8),(.16,1.84),(.6,1.42),
                      (1.02,1.4),(.93,.98),(-1.12,.96)],0,.302,.013,(2.08,1.18))
panel('Waving tail',[(-.87,1.54),(-1.18,1.86),(-1.36,1.91),(-1.49,1.76),
                    (-1.67,1.87),(-1.82,1.79),(-1.73,1.66),(-1.65,1.45),
                    (-1.47,1.50),(-1.37,1.68),(-1.18,1.6),(-1.07,1.39)],
      0,.185,.064,(3.26,.47))
# The seat is a solid, rounded, slightly waisted board across the cheeks.
seat = [(-.975,-.33),(-.896,-.51),(-.71,-.535),(-.481,-.427),(-.25,-.51),
        (-.09,-.49),(.019,-.365),(-.008,-.08),(.035,.233),(-.029,.463),
        (-.197,.51),(-.505,.434),(-.735,.54),(-.946,.45),(-.986,.194)]
panel('Polished saddle',seat,1.922,.169,.078,(2.96,1.64),horizontal=True,smooth=3)


def stud(x,h,z,r,mat):
    b.ops.mesh.primitive_cylinder_add(vertices=24,radius=r,depth=.004,location=xyz(x,h,z))
    ob = b.context.object
    ob.name = mat.name
    ob.data.materials.append(mat)


for x in (-.828,-.116):
    for z in (-.222,.222):
        stud(x,2.006,z,.019,sienna)
        stud(x,2.007,z,.015,peg)

haunch = [(-1.30,.94),(-1.54,1.46),(-1.49,1.59),(-1.401,1.66),
          (-1.22,1.55),(-1.13,1.64),(-1.00,1.58),(-.86,1.64),
          (-.654,1.47),(-.63,1.16),(-.929,.929)]
hind = [(-1.305,.97),(-.896,.964),(-.563,.842),(-.61,.749),
        (-.592,.608),(-.726,.565),(-.91,.663),(-1.083,.579),(-1.245,.662),
        (-1.39,.457),(-1.543,.44),(-1.678,.58),(-1.697,.731),(-1.513,.914),
        (-1.46,.804),(-1.228,.75)]
shoulder = [(.454,.851),(.222,1.225),(.239,1.511),(.41,1.65),(.602,1.56),
            (.71,1.606),(.946,1.527),(.99,1.248),(1.435,1.082),(1.533,.93),
            (1.45,.79),(1.143,.805),(.879,.823),(.659,.797),(.448,.812)]
fore = [(1.053,.822),(1.457,.831),(1.518,.636),(1.426,.422),(1.322,.42),
        (1.088,.567),(.911,.5),(.774,.564),(.617,.509),(.435,.628),(.222,.549),
        (.104,.655),(.093,1.06),(.231,1.054),(.416,.821),(.47,.773),
        (.62,.751),(.72,.771),(.98,.739)]
R = 6
def rise(x):
    return R-sqrt(R*R-x*x)


for s in (-1,1):
    panel('Body cheek',body,.226*s,.155,.048,(2.21+s*.63,-.13+s*.10))
    panel('Haunch',haunch,.393*s,.19,.070,(2.56,.53+s*.23))
    panel('Hind hoof',hind,.393*s,.19,.047,(2.56,.53+s*.23))
    panel('Shoulder',shoulder,.393*s,.19,.070,(3.26,.65+s*.41))
    panel('Outstretched forefoot',fore,.393*s,.19,.032,(3.26,.65+s*.41))
    bottom = [(i*.025,rise(i*.025)) for i in range(-76,77)]
    tip = [(2.09,.392),(2.258,.429),(2.331,.467),(2.335,.606),
           (2.208,.655),(2.064,.615),(1.90,rise(1.90)+.223)]
    top = [(i*.025,rise(i*.025)+.223) for i in range(75,-76,-1)]
    panel('Runner',bottom+tip+top+[(-a,v) for a,v in reversed(tip)],
          s*.793,.154,.024,(2.75,3.78),rail)
for x,w in [(-1.483,.277),(-.46,.19),(.683,.196),(1.383,.293)]:
    h = rise(x)+.182
    panel('Cross brace',[(x-w/2,-.87),(x+w/2,-.87),(x+w/2,.87),(x-w/2,.87)],
          h+.039,.134,.009,(2.77,1.88+x*.34),rail,horizontal=True,smooth=0)
    for s in (-1,1):
        for u in (-.26,.26):
            stud(x+u*w,h+.106,s*.79,.012,iron)


b.ops.export_scene.gltf(filepath=str(root/'rocker/chestnut.glb'), export_format='GLB',
                        export_yup=True,export_apply=True,export_image_format='AUTO')

# Save a self-contained, editable studio file and two opposite views for comparison.
scene.world = b.data.worlds.new('Bounce')
scene.world.color = (.26,.28,.34)
b.ops.mesh.primitive_plane_add(size=200)
b.context.object.data.materials.append(material('Ash',(.133,.134,.145),.88))
for point, size, power in [((-2,-4,7),2.7,960),((3,3,5),2,600)]:
    b.ops.object.light_add(type='AREA',location=point)
    light = b.context.object
    light.data.energy = power
    light.data.size = size
    light.rotation_euler = (Vector((0,0,1.4))-light.location).to_track_quat('-Z','Y').to_euler()
b.ops.object.camera_add()
scene.camera = b.context.object
scene.render.engine = 'CYCLES'
scene.cycles.samples = 16
scene.render.resolution_percentage = 100
for name,position,aim,lens,w,h in [
    ('chestnut',(3.3,-8.2,4.18),(0,0,1.405),59,1440,1080),
    ('chestnut-detail',(3.81,3.4,3.56),(.956,0,2.25),61,1110,840)]:
    camera = scene.camera
    camera.location = position
    camera.rotation_euler = (Vector(aim)-camera.location).to_track_quat('-Z','Y').to_euler()
    camera.data.lens = lens
    scene.render.resolution_x,scene.render.resolution_y = w,h
    scene.render.filepath = str(art/(name+'.png'))
    if name=='chestnut':
        b.ops.wm.save_as_mainfile(filepath=str(art/'Chestnut.blend'))
    b.ops.render.render(write_still=True)
