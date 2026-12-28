extends RefCounted
## Shared procedural mesh assets. Built once before the road starts scrolling.
const INK=Color("#0a0a0f")

static func make_lamp_arc(side: int) -> ArrayMesh:
	var st:=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var rings: Array=[]
	for i in range(15):
		var angle:=1.38*float(i)/14.0
		var center:=Vector3(-float(side)*1.8*(1.0-cos(angle)),1.8*sin(angle),0)
		var tangent:=Vector3(-float(side)*sin(angle),cos(angle),0)
		var cross_axis:=Vector3(tangent.y,-tangent.x,0)
		var ring: Array[Vector3]=[]
		for j in range(10):
			var around:=TAU*float(j)/10.0
			ring.append(center+(cross_axis*cos(around)+Vector3(0,0,sin(around)))*0.093)
		rings.append(ring)
	for i in range(14):
		for j in range(10):
			var next: int=(j+1)%10
			var a: Vector3=rings[i][j]
			var b: Vector3=rings[i][next]
			var c: Vector3=rings[i+1][j]
			var d: Vector3=rings[i+1][next]
			# Normals face outward along the single continuous curved tube.
			var normal: Vector3=(a-b).cross(c-b)
			var center: Vector3=(rings[i][j]+rings[i][(j+5)%10])*0.5
			if normal.dot(a-center)>0:
				for vertex in [a,b,c,b,d,c]:
					st.add_vertex(vertex)
			else:
				for vertex in [a,c,b,b,c,d]:
					st.add_vertex(vertex)
	st.index()
	st.generate_normals()
	return st.commit()

static func make_wire_mesh() -> ArrayMesh:
	var st:=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var cables: Array=[
		{"x":-1.12,"y":6.55,"sag":0.95},
		{"x":1.12,"y":6.55,"sag":1.05},
	]
	var steps:=14
	var half_w:=0.024
	for cable in cables:
		var cx: float=cable.x
		var cy: float=cable.y
		var sag: float=cable.sag
		var rings: Array=[]
		for k in range(steps+1):
			var t:=float(k)/float(steps)
			var z:=10.0+40.0*t
			var y:=cy-sag*4.0*t*(1.0-t)
			rings.append([Vector3(cx-half_w,y,z),Vector3(cx,y+half_w,z),Vector3(cx+half_w,y,z),Vector3(cx,y-half_w,z)])
		for k in range(steps):
			var r0: Array=rings[k]
			var r1: Array=rings[k+1]
			for s in range(4):
				var s2:=(s+1)%4
				var a: Vector3=r0[s]
				var b: Vector3=r0[s2]
				var c: Vector3=r1[s]
				var d: Vector3=r1[s2]
				for v in [a,b,d,a,d,c]:
					st.set_color(INK)
					st.set_normal(Vector3(0,1,0))
					st.add_vertex(v)
	return st.commit()

static func make_palm_mesh(seed_value: int, height: float, frond_len: float, lean: float) -> ArrayMesh:
	var r:=RandomNumberGenerator.new()
	r.seed=seed_value
	var st:=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var segs:=15
	var sides:=8
	var pts: Array[Vector3]=[]
	var radii: Array[float]=[]
	for i in range(segs+1):
		var t:=float(i)/float(segs)
		var p:=Vector3(lean*t*t+sin(t*2.4+float(seed_value)*0.31)*0.16*t,height*t,0.0)
		pts.append(p)
		radii.append(lerpf(0.28,0.13,t))
	for i in range(segs):
		var col:=Color("#645244") if i%2==0 else Color("#755f4d")
		for s in range(sides):
			var a0:=TAU*float(s)/float(sides)
			var a1:=TAU*float(s+1)/float(sides)
			var p00:=pts[i]+Vector3(cos(a0),0,sin(a0))*radii[i]
			var p01:=pts[i]+Vector3(cos(a1),0,sin(a1))*radii[i]
			var p10:=pts[i+1]+Vector3(cos(a0),0,sin(a0))*radii[i+1]
			var p11:=pts[i+1]+Vector3(cos(a1),0,sin(a1))*radii[i+1]
			_add_colored_tri(st,[p00,p10,p11],[col,col.darkened(0.10),col.darkened(0.10)])
			_add_colored_tri(st,[p00,p11,p01],[col,col.darkened(0.06),col.darkened(0.12)])
			var ring_low:=p00.lerp(p10,0.89)
			var ring_right:=p01.lerp(p11,0.89)
			var normal:=Vector3(cos(a0),0,sin(a0))*0.009
			var normal_right:=Vector3(cos(a1),0,sin(a1))*0.009
			var ink:=Color("#302b29")
			_add_colored_tri(st,[ring_low+normal,p10+normal,p11+normal_right],[ink,ink,ink])
			_add_colored_tri(st,[ring_low+normal,p11+normal_right,ring_right+normal_right],[ink,ink,ink])
	var top: Vector3=pts[segs]
	var teal_dark:=Color("#263e38")
	var teal_mid:=Color("#425d4c")
	var teal_light:=Color("#83906a")
	var purple_dark:=Color("#2d4137")
	var purple_mid:=Color("#435b44")
	var purple_light:=Color("#7f8760")
	var frond_count:=10
	for f in range(frond_count):
		var angle:=TAU*float(f)/float(frond_count)+r.randf_range(-0.16,0.16)
		var dir:=Vector3(cos(angle),0.0,sin(angle))
		var sidev:=Vector3(-sin(angle),0.0,cos(angle))
		var fl:=frond_len*r.randf_range(0.84,1.14)
		var lift:=r.randf_range(1.6,2.8)
		var droop:=r.randf_range(2.7,4.0)
		var is_purple:=(f%3==1)
		var c_base:=purple_dark if is_purple else teal_dark
		var c_mid:=purple_mid if is_purple else teal_mid
		var c_tip:=purple_light if is_purple else teal_light
		var steps:=14
		var prev: Array=[]
		for step in range(steps+1):
			var t:=float(step)/float(steps)
			var spine:=top+dir*(fl*t)+Vector3(0.0,lift*t-droop*t*t,0.0)
			var width:=sin(PI*t)*(0.83+0.16*t)
			var notch:=1.0 if step%2==0 else 0.62
			var drop:=0.30*t+0.28
			var left:=spine+sidev*width*notch+Vector3(0,-drop*0.65,0)
			var right:=spine-sidev*width*notch+Vector3(0,-drop*0.65,0)
			var center:=spine+Vector3(0,-drop*0.18,0)
			var cols:=[left,center,right]
			if step>0:
				var tp:=float(step-1)/float(steps)
				for j in range(2):
					var a0: Vector3=prev[j]
					var a1: Vector3=prev[j+1]
					var b0: Vector3=cols[j]
					var b1: Vector3=cols[j+1]
					var c00:=_frond_color(j,tp,c_base,c_mid,c_tip)
					var c01:=_frond_color(j+1,tp,c_base,c_mid,c_tip)
					var c10:=_frond_color(j,t,c_base,c_mid,c_tip)
					var c11:=_frond_color(j+1,t,c_base,c_mid,c_tip)
					_add_colored_tri(st,[a0,b0,b1],[c00,c10,c11])
					_add_colored_tri(st,[a0,b1,a1],[c00,c11,c01])
			if step>1 and step<steps:
					var a: Vector3=prev[1]+Vector3(0,0.025,0)
					var b: Vector3=cols[1]+Vector3(0,0.025,0)
					var vein:=sidev*0.023
					var vein_color:=Color("#26342e")
					_add_colored_tri(st,[a-vein,b-vein,b+vein],[vein_color,vein_color,vein_color])
					_add_colored_tri(st,[a-vein,b+vein,a+vein],[vein_color,vein_color,vein_color])
			prev=cols
	# Crown center knob.
	_add_colored_tri(st,[top+Vector3(-0.22,0.16,-0.18),top+Vector3(0.22,0.16,-0.18),top+Vector3(0,0.48,0.24)],[teal_dark,teal_dark,teal_mid])
	_add_colored_tri(st,[top+Vector3(0.22,0.16,0.18),top+Vector3(-0.22,0.16,0.18),top+Vector3(0,0.48,-0.24)],[teal_dark,teal_dark,teal_mid])
	st.generate_normals()
	return st.commit()

static func make_tuft_mesh(seed_value: int) -> ArrayMesh:
	var r:=RandomNumberGenerator.new()
	r.seed=seed_value
	var st:=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var base_col:=Color("#43583f")
	var mid_col:=Color("#56684d")
	var tip_col:=Color("#788366")
	for blade in range(7):
		var a:=r.randf_range(0.0,TAU)
		var lean:=r.randf_range(0.15,0.55)
		var h:=r.randf_range(0.34,0.66)
		var w:=r.randf_range(0.055,0.095)
		var dir:=Vector3(cos(a),0,sin(a))
		var side:=Vector3(-sin(a),0,cos(a))
		var base:=Vector3(r.randf_range(-0.18,0.18),0.0,r.randf_range(-0.18,0.18))
		var p0:=base-side*w
		var p1:=base+side*w
		var mid:=base+dir*(lean*h*0.45)+Vector3(0,h*0.55,0)
		var tip:=base+dir*(lean*h)+Vector3(0,h,0)
		_add_colored_tri(st,[p0,p1,mid],[base_col,base_col,mid_col])
		_add_colored_tri(st,[p0,mid,tip],[base_col,mid_col,tip_col])
	return st.commit()

static func make_outcrop_mesh(seed_value: int) -> ArrayMesh:
	var st:=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var base_ring: Array[Vector3]=[]
	var upper_ring: Array[Vector3]=[]
	var local:=RandomNumberGenerator.new()
	local.seed=seed_value
	for i in range(8):
		var angle:=TAU*float(i)/8.0
		var direction:=Vector3(cos(angle),0,sin(angle))
		base_ring.append(direction*local.randf_range(8.0,12.5))
		upper_ring.append(direction*local.randf_range(3.0,6.0)+Vector3(0,local.randf_range(1.5,3.6),0))
	var center:=Vector3(0,1.1,0)
	var summit:=Vector3(local.randf_range(-3.0,3.0),local.randf_range(4.2,6.1),local.randf_range(-3.0,3.0))
	var shades: Array[Color]=[Color("#383341"),Color("#493e4a"),Color("#332f3c"),Color("#463944")]
	for i in range(base_ring.size()):
		var next: int=(i+1)%base_ring.size()
		var color:=shades[i%shades.size()]
		_outcrop_face(st,base_ring[i],base_ring[next],upper_ring[i],center,color)
		_outcrop_face(st,base_ring[next],upper_ring[next],upper_ring[i],center,color.darkened(0.08))
		_outcrop_face(st,upper_ring[i],upper_ring[next],summit,center,color.lightened(0.07))
		_outcrop_face(st,base_ring[i],Vector3.ZERO,base_ring[next],center,color.darkened(0.18))
	st.generate_normals()
	return st.commit()

static func _outcrop_face(st: SurfaceTool, a: Vector3, b: Vector3, c: Vector3, inside: Vector3, color: Color) -> void:
	# Godot uses clockwise winding for front faces.
	if (b-a).cross(c-a).dot(inside-a)<0.0:
		var swap:=b
		b=c
		c=swap
	_add_colored_tri(st,[a,b,c],[color,color,color])

static func make_rock_mesh(seed_value: int) -> ArrayMesh:
	var r:=RandomNumberGenerator.new()
	r.seed=seed_value
	var st:=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var top:=Vector3(0.05,0.62,-0.05)
	var ring: Array[Vector3]=[]
	for i in range(6):
		var a:=TAU*float(i)/float(6)
		ring.append(Vector3(cos(a)*r.randf_range(0.42,0.62),r.randf_range(-0.05,0.08),sin(a)*r.randf_range(0.36,0.58)))
	var top_col:=Color("#64596a")
	var side_cols: Array=[Color("#494252"),Color("#554b5b"),Color("#3c3747")]
	for i in range(6):
		var p0: Vector3=ring[i]
		var p1: Vector3=ring[(i+1)%6]
		var c: Color=side_cols[i%side_cols.size()]
		_add_colored_tri(st,[p0,p1,top],[c,c.darkened(0.10),top_col])
		_add_colored_tri(st,[Vector3(0,-0.10,0),p1,p0],[c.darkened(0.22),c.darkened(0.12),c.darkened(0.2)])
	st.generate_normals()
	return st.commit()

static func _frond_color(column: int, t: float, base: Color, mid: Color, tip: Color) -> Color:
	var c:=mid.lerp(tip,clampf(t,0.0,1.0))
	if column==1:
		c=base.lerp(c,0.15+0.35*clampf(t,0.0,1.0))
	else:
		c=c.lightened(0.06)
	return c

static func _add_colored_tri(st: SurfaceTool, points: Array, colors: Array) -> void:
	for i in range(3):
		st.set_color(colors[i])
		st.add_vertex(points[i])
