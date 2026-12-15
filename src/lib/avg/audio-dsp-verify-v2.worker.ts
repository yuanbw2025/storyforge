import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { executeAvgAudioDspWorkerRequestV2, type AvgAudioDspWorkerReplyV2 } from './audio-dsp-worker-protocol-v2'
if (typeof document !== 'undefined') throw new SfProjectCopyError("/source_085d8138382001efc4da8104", '[avg-audio-process] DSP Worker不能在主窗口启动')
const port = self as unknown as { onmessage: ((event: MessageEvent<unknown>) => void) | null; postMessage: (value: AvgAudioDspWorkerReplyV2, transfer: Transferable[]) => void }
port.onmessage = event => {
  if ((event.data as { mode?: unknown })?.mode !== 'verify') throw new SfProjectCopyError("/source_b5e987c7d6665610b2b1fc67", '[avg-audio-process] verify Worker只接受完整复算')
  port.postMessage(executeAvgAudioDspWorkerRequestV2(event.data), [])
}
