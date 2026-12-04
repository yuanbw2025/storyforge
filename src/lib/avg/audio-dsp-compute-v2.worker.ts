import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { executeAvgAudioDspWorkerRequestV2, type AvgAudioDspWorkerReplyV2 } from './audio-dsp-worker-protocol-v2'
if (typeof document !== 'undefined') throw new SfProjectCopyError("/source_085d8138382001efc4da8104", '[avg-audio-process] DSP Worker不能在主窗口启动')
const port = self as unknown as { onmessage: ((event: MessageEvent<unknown>) => void) | null; postMessage: (value: AvgAudioDspWorkerReplyV2, transfer: Transferable[]) => void }
port.onmessage = event => {
  if ((event.data as { mode?: unknown })?.mode !== 'compute') throw new SfProjectCopyError("/source_f79b7ba69ea54add24e06b90", '[avg-audio-process] compute Worker只接受实际计算')
  const reply = executeAvgAudioDspWorkerRequestV2(event.data)
  port.postMessage(reply, reply.ok && reply.mode === 'compute' ? [reply.pcm] : [])
}
