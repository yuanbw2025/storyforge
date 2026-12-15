import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useLayoutEffect,useRef,useState } from 'react'
import type { TtrpgOpenVoiceAuditionV1 } from '../../lib/ttrpg/open-voice-audition'
import { ttrpgOpenVoiceReadingPositionV1 } from '../../lib/ttrpg/open-voice-timeline-contract'
import { applyTtrpgNarrationRateV1,useTtrpgNarrationRateV1 } from '../../lib/ttrpg/narration-listening-preferences'

/** A private draft preview, not an accepted E16 track or word alignment. */
export default function TtrpgOpenVoiceAuditionPlayer(props: { audition: TtrpgOpenVoiceAuditionV1; url: string; register: (stop: (()=>void)|null)=>void; onFailure: ()=>void }) {
  const sfProjectCopy = useSfProjectCopy()

  const node=useRef<HTMLAudioElement|null>(null),[position,setPosition]=useState({active:-1,previous:-1,next:0})
  const {sourceText,generatedTimeline}=props.audition
  const {clock:timeline,normalizedText:readingText}=generatedTimeline
  const {originalPart}=timeline,{active}=position
  const {url,register}=props
  const narrationRate=useTtrpgNarrationRateV1()
  useLayoutEffect(()=>{
    const element=node.current
    if(!element)return
    element.src=url;element.muted=false
    const stop=()=>{element.muted=true;element.pause();element.removeAttribute('src');element.load()}
    register(stop)
    return()=>{stop();register(null)}
  },[url,register])
  useLayoutEffect(()=>{if(node.current)applyTtrpgNarrationRateV1(node.current,narrationRate)},[narrationRate,url,register])
  const sample=(element:HTMLAudioElement)=>{
    setPosition(ttrpgOpenVoiceReadingPositionV1(timeline,element.currentTime))
  }
  const segment=active>=0?timeline.segments[active]:undefined
  const seek=(index:number)=>{
    const element=node.current,row=timeline.segments[index]
    if(!element||!row||!Number.isFinite(element.duration))return
    element.currentTime=Math.min(element.duration,row.sampleOffset/timeline.sampleRate);sample(element)
  }
  return <section data-testid="ttrpg-voice-audition">
    <h4><SfProjectMessage id="/source_6dc59f809d4a31b2cce658e6" /></h4><p><SfProjectMessage id="/source_ac85faba1f03637d5101962e" /></p>
    <p><SfProjectMessage id="/source_2c8a521a7c658ede84dc2b7b" /></p>
    <p className="sf-open-audio-caption" aria-label={sfProjectCopy.text("/source_de6bd8c8c2566018ad369650")}>{sourceText.slice(0,originalPart.textOffset)}<mark aria-label={sfProjectCopy.text("/source_b649ca87f231dc2fd8c60e65")}>{sourceText.slice(originalPart.textOffset,originalPart.textOffset+originalPart.textLength)}</mark>{sourceText.slice(originalPart.textOffset+originalPart.textLength)}</p>
    <p className="sf-open-audio-caption" aria-label={sfProjectCopy.text("/source_6941cf9702f41dce640acd4b")}>{segment?<>{readingText.slice(0,segment.readingOffsetUtf16)}<mark>{readingText.slice(segment.readingOffsetUtf16,segment.readingOffsetUtf16+segment.readingLengthUtf16)}</mark>{readingText.slice(segment.readingOffsetUtf16+segment.readingLengthUtf16)}</>:readingText}</p>
    <p><SfProjectMessage id="/source_a18159d7d7d3baf5ec4fb11c" /></p>
    <audio ref={node} controls preload="metadata" src={props.url} aria-label={sfProjectCopy.text("/source_4d92c36e32f879c9451082a7")} onTimeUpdate={e=>sample(e.currentTarget)} onSeeked={e=>sample(e.currentTarget)}
      onLoadedMetadata={e=>{const el=e.currentTarget,expected=timeline.samples/timeline.sampleRate;if(!Number.isFinite(el.duration)||el.duration<=0||Math.abs(el.duration-expected)>.02){el.pause();props.onFailure()}}}
      onError={props.onFailure}/>
    <div className="sf-open-audio-actions"><button disabled={position.previous<0} onClick={()=>seek(position.previous)}><SfProjectMessage id="/source_96fcdb17244e2b0974260219" /></button><button disabled={active<0} onClick={()=>seek(active)}><SfProjectMessage id="/source_e335eb867ff6f5b9836eb6b0" /></button><button disabled={position.next<0} onClick={()=>seek(position.next)}><SfProjectMessage id="/source_b194ab9d2b2825e591caf076" /></button></div>
  </section>
}
