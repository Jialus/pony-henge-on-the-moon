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
cream=mat("Plush",(.017,.015,.018),.92)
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
oval((-.09,1.35,0),(1.09,.49,.49))
oval((-.83,1.38,0),(.49,.54,.49))
oval((.58,1.33,0),(.48,.56,.48))
oval((.77,1.84,0),(.41,.75,.375),-.41)
oval((1.177,2.257,0),(.489,.486,.396))
oval((1.435,2.13,0),(.543,.352,.339),-.915)
oval((1.691,1.813,0),(.308,.206,.316),-.59)
for s in (-1,1):
    for x in [-.837,.64]:
        u=x+.185*(1 if x>0 else -1)
        line([(x,1.403,s*.265,1.37),(x,1.05,s*.301,1.12),((x+u)/2,.68,s*.346,.94),(u,.389,s*.383)],.223,cream)
        oval((u,.409,s*.383),(.23,.196,.223))
    oval((1.14,2.57,s*.356),(.179,.104,.219),.31)
m=mold('Pelt',.014)
for v in m.data.vertices:
    x,d,h=v.co
    # Tuck the muzzle underneath the brow, keeping the poll at the handle.
    def ramp(t):
        t=max(0,min(1,t))
        return t*t*(3-2*t)
    nose=ramp((x-1.11)/.37)*ramp((2.52-h)/.64)
    bridge=ramp((x-1.42)/.21)*math.exp(-((h-2.128)/.144)**2)
    v.co.x-=.141*nose+.068*bridge
    v.co.z=max(.304,h-.071*nose)
    v.co.y*=1-.13*nose-.098*bridge-.052*math.exp(-((x-1.38)/.26)**2-((h-2.27)/.18)**2)
b.ops.export_scene.gltf(filepath=str(root/'artwork/Button.glb'),export_format='GLB')
b.ops.wm.save_as_mainfile(filepath=str(root/'artwork/Button.blend'))
