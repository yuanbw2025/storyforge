import type { AtlasFeature, Point } from './geometry'
import { seedRandom } from '../engine/random'

/** Visual spurs stay close to an authored ridge. They are shading strokes, not
 * new named mountains, measured heights or a second geographic data source. */
export function atlasRidgeProfiles(feature: AtlasFeature, seed: string) {
  const profiles = [{ points: feature.points, radius: 39, strength: 1 }]
  const rng = seedRandom(seed + JSON.stringify(feature.points) + ':spurs')
  for (let i=1;i<feature.points.length;i++) {
    const [x,y]=feature.points[i-1], [u,v]=feature.points[i], length=Math.hypot(u-x,v-y)
    if(length<8)continue
    const dx=(u-x)/length,dy=(v-y)/length,count=Math.ceil(length/24)
    for(let j=0;j<count;j++) {
      const t=(j+0.25+rng()*0.5)/count, side=j%2?-1:1, spread=14+rng()*20
      const a:Point=[x+(u-x)*t,y+(v-y)*t]
      const b:Point=[a[0]+(-dy*side-dx*0.25)*spread*0.6,a[1]+(dx*side-dy*0.25)*spread*0.6]
      const end:Point=[a[0]+(-dy*side-dx*0.45)*spread,a[1]+(dx*side-dy*0.45)*spread]
      profiles.push({points:[a,b,end],radius:16,strength:0.32+rng()*0.18})
    }
  }
  return profiles
}
