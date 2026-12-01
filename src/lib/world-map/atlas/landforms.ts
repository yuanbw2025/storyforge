import type { AtlasFeature, Point } from './geometry'
import { seedRandom } from '../engine/random'

/** Some model ranges arrive as a compact area instead of a crest line. Shade
 * their principal axis, not their perimeter: a thick perimeter makes a flat blob.
 * Author coordinates are never rewritten by this rendering interpretation. */
export function atlasRidgeSpine(points: Point[]): Point[] {
  if (points.length < 4) return points
  const width = Math.max(...points.map(p => p[0])) - Math.min(...points.map(p => p[0]))
  const height = Math.max(...points.map(p => p[1])) - Math.min(...points.map(p => p[1]))
  const area = Math.abs(points.reduce((sum, [x,y], i) => {
    const [u,v] = points[(i+1)%points.length]; return sum+x*v-u*y
  },0))/2
  if (width * height < 4 || area / (width * height) < 0.7) return points
  const center: Point = points.reduce(([x,y],[u,v]) => [x+u/points.length,y+v/points.length], [0,0])
  let xx=0, yy=0, xy=0
  for(const [x,y] of points) { xx+=(x-center[0])**2; yy+=(y-center[1])**2; xy+=(x-center[0])*(y-center[1]) }
  const angle = Math.atan2(2*xy,xx-yy)/2, dx=Math.cos(angle), dy=Math.sin(angle)
  const projection = points.map(([x,y]) => (x-center[0])*dx+(y-center[1])*dy)
  return [Math.min(...projection)*0.78,0,Math.max(...projection)*0.78].map(t => [center[0]+dx*t,center[1]+dy*t])
}

/** Visual spurs stay close to an authored ridge. They are shading strokes, not
 * new named mountains, measured heights or a second geographic data source. */
export function atlasRidgeProfiles(feature: AtlasFeature, seed: string) {
  const spine = atlasRidgeSpine(feature.points)
  const profiles = [{ points: spine, radius: 17, strength: 1 }]
  const rng = seedRandom(seed + JSON.stringify(feature.points) + ':spurs')
  for (let i=1;i<spine.length;i++) {
    const [x,y]=spine[i-1], [u,v]=spine[i], length=Math.hypot(u-x,v-y)
    if(length<8)continue
    const dx=(u-x)/length,dy=(v-y)/length,count=Math.ceil(length/24)
    for(let j=0;j<count;j++) {
      const t=(j+0.25+rng()*0.5)/count, side=j%2?-1:1, spread=14+rng()*20
      const a:Point=[x+(u-x)*t,y+(v-y)*t]
      const b:Point=[a[0]+(-dy*side-dx*0.25)*spread*0.6,a[1]+(dx*side-dy*0.25)*spread*0.6]
      const end:Point=[a[0]+(-dy*side-dx*0.45)*spread,a[1]+(dx*side-dy*0.45)*spread]
      profiles.push({points:[a,b,end],radius:9,strength:0.32+rng()*0.18})
    }
  }
  return profiles
}
