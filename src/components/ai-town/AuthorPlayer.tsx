import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import type { Project,WorkspaceScope } from '../../lib/types';
import AiTownPanel from './AiTownPanel';
export default function AuthorPlayer({scope,project,sessionId,page,onSession}:{scope:WorkspaceScope|null;project?:Project;sessionId:number|null;page:string;onSession:(id:number)=>void}){
 if(!scope||!project)return <section className="lf-paper"><h3><SfProjectMessage id="/source_3742e29ca7cea7035b4cb132" /></h3><p><SfProjectMessage id="/source_653f560e424d0e4c853281b5" /></p></section>;
 return <div className="town-runtime"><AiTownPanel key={`${scope.projectId}:${scope.worldId}:${scope.workId}`} project={project} worldGroupId={null} workspaceScope={scope} initialSessionId={sessionId} view={page as 'play'|'relationships'|'history'} onSessionSelected={onSession}/></div>;
}
