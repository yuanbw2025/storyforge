<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="motion-comic-prompt-engineering-and-quality-rules" class="project-doc-anchor" aria-hidden="true"></span><span id="methodik-prompt-engineering-und-qualitatsregeln-fur-animierte-comics" class="project-doc-anchor" aria-hidden="true"></span>Methodik: Prompt-Engineering und Qualitätsregeln für animierte Comics {#方法论-漫剧prompt工程与质量规则}
::: tip Quelle der Migration
Diese Seite wurde aus den ursprünglichen Prompt-Unterlagen im Word-Format in Markdown übertragen. Struktur, Terminologie, Tabellen und Beispiele der Vorlage wurden dabei so weit wie möglich beibehalten. Die hier aufgeführten Prompts sind Materialien für die kreative Arbeit und methodische Referenzen; sie sind nicht mit der einzigen Ausführungsvorlage im aktuellen StoryForge-Code gleichzusetzen. Für das tatsächliche Produktverhalten sind das aktuelle Repository und die aktuelle Benutzeroberfläche maßgeblich.
:::




## <span id="zweck-des-dokuments" class="project-doc-anchor" aria-hidden="true"></span>Zweck des Dokuments {#文档定位}

Diese Methodik konzentriert sich auf die schrittweise Gestaltung von Prompts für Comic-Dramen, Faktentreue, audiovisuelle Umsetzbarkeit, Qualitätsprüfung und die Verzahnung von Arbeitsabläufen. Das Hauptziel ist eine Methode für das Prompt-Engineering, die Generierung, Überprüfung und iterative Überarbeitung ermöglicht und sich in den kreativen Prozess integrieren lässt.

## <span id="five-core-conclusions" class="project-doc-anchor" aria-hidden="true"></span><span id="i-die-wichtigste-schlussfolgerung" class="project-doc-anchor" aria-hidden="true"></span>I. Die wichtigste Schlussfolgerung {#一、最重要的结论}

1.  Drehbuch und Storyboard müssen in getrennten Phasen entstehen. Empfohlener Ablauf: ursprüngliche Geschichte oder Roman → zentrale Handlungspunkte und Adaptionsentscheidungen → standardisiertes Drehbuch für einen animierten Comic → Storyboard-Produktionspaket → Bild- und Videogenerierung, Vertonung und Schnitt. Drehbucharbeit, Storyboarding, Regie, Bildprompts und Prüfung in einen einzigen Prompt zu packen, erhöht das Risiko falscher Figurenzuordnungen, ungenauer Laufzeiten und fehlender Formatelemente erheblich.

2.  Aufhänger dürfen nicht Vorrang vor dem Originaltext haben. Aufhänger für Anfang und Ende sollen aus Gefahren, Unterschieden in Identität oder Status, unabgeschlossenen Handlungen, Enthüllungen oder emotionalen Brüchen im Ausgangsmaterial gewonnen werden. Erfinde keine neuen Tatsachen, ziehe keine Enthüllungen vor und schreibe die Handlung nicht auf minderwertige Weise fort, nur um sie „packender“ zu machen.

3.  Ein hohes Tempo bedeutet nicht, dass man Ursache und Wirkung streicht. Beim Straffen besteht die häufigste Gefahr darin, nötige Vorbereitungen zu streichen. Dadurch wirken Dialogzeilen unvermittelt, Figuren wissen plötzlich Dinge, die sie nicht wissen dürften, und Handlungen gehen nicht mehr schlüssig ineinander über. Streiche Wiederholungen, aber lass die Gründe stehen, die nötig sind, um das spätere Verhalten zu verstehen.

4.  Visuelles Erzählen heißt nicht, Kamerafachbegriffe anzuhäufen. Wirksames visuelles Erzählen übersetzt abstrakte innere Zustände in Handlungen, Mikroexpressionen, räumliche Anordnungen, Requisiten und Folgen. Unwirksam ist es, widersprüchliche Wechsel der Einstellungsgröße in eine einzige Einstellung zu packen, abstrakte Begriffe zu verwenden, die sich nicht darstellen lassen, oder mehrere Dialogzeilen und komplexe Handlungen in einer extrem kurzen Einstellung unterzubringen.

5.  Der Prompt muss einen eigenen Validierungsschritt enthalten. Eine häufige Schwachstelle sind detaillierte Vorgaben zur visuellen Umsetzung und zum Ausgabeformat bei zu unklaren Anforderungen an die Selbstprüfung und die Konsistenz der Figuren. Besonders riskante Fehler betreffen meist die Dauer, die Figuren, die Zuordnung von Dialogzeilen, die Treue zur Vorlage und die logische Kontinuität.

## <span id="failure-classes-and-review-order" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-haufige-fehlermuster" class="project-doc-anchor" aria-hidden="true"></span>2. Häufige Fehlermuster {#二、常见失败模式}

Besonders zu vermeiden sind unter anderem folgende Fehler:

- Das Bildmotiv oder die Handlung lässt sich in der vorgegebenen Einstellung nicht vollständig umsetzen.

- Diskrepanz von Rhythmus, Haken und Informationsdichte.

- Ausgabefelder fehlen oder die Anweisungen wurden nicht vollständig befolgt.

- Fehler bei Dialog, Erzähltext und Zuordnung der Sprechenden.

- Fakten aus dem Ausgangsmaterial werden ausgelassen, umgeschrieben oder ohne Grundlage erweitert.

- Angaben zu den Figuren, ihr Aussehen, ihr Zustand und ihre Beziehungen sind nicht konsistent.

- Bruch in der Kausalität, der zeitlichen Abfolge, der räumlichen Kontinuität oder dem Kontext.

- Die Formulierung klingt steif, gibt die Bedeutung ungenau wieder oder passt nicht zur Figur.

- Die Dauer einer Einstellung, die Zeitleiste oder die Gesamtdauer ist falsch berechnet.

- Ignoriere die Compliance-Vorgaben der Vertriebskanäle und die Produktionsbeschränkungen.

Prüfe die Qualität in dieser Reihenfolge: Fakten und wer spricht → Kausalität und Kontinuität → Dauer und Informationslast pro Einstellung → Figurenkonsistenz und visuelle Stimmigkeit → Rhythmus und Spannungsanreize → Format und Sprache → Konformität und Produktion. Beurteile nicht zuerst den Nervenkitzel, um die faktische Grundlage erst später nachzuliefern.

## <span id="separate-the-work-into-stages" class="project-doc-anchor" aria-hidden="true"></span><span id="_3-standardablauf-in-funf-phasen" class="project-doc-anchor" aria-hidden="true"></span>3. Standardablauf in fünf Phasen {#三、标准五阶段工作流}

### <span id="phase-1-belege-aus-dem-ausgangsmaterial-erfassen" class="project-doc-anchor" aria-hidden="true"></span>Phase 1: Belege aus dem Ausgangsmaterial erfassen {#阶段1-素材证据登记}

Extrahiere die Figuren, Identitäten, Beziehungen, den Zeitverlauf, die Schauplätze, Requisiten, bekannten Informationen, ursprünglichen Dialogzeilen, Schlüsselhandlungen, Ursache-Wirkungs-Ketten, Vorausdeutungen und den Punkt, an dem die Eingabe endet. Alle späteren Änderungen sollten sich auf Belege im Ausgangsmaterial zurückführen lassen.

### <span id="phase-2-adaptionsentscheidungen-und-straffung-der-handlung" class="project-doc-anchor" aria-hidden="true"></span>Phase 2: Adaptionsentscheidungen und Straffung der Handlung {#阶段2-改编决策与情节压缩}

Markiere Inhalte zum Beibehalten, Kürzen, Zusammenführen, Umordnen oder Visualisieren oder kennzeichne sie als „Ergänzungen zulässig“ oder „keine neuen Inhalte“. Ergänze nur Handlungen und Übergänge, die nötig sind, damit die Einstellungen verständlich sind. Schreibe keine neuen Handlungselemente über das Ende der Eingabe hinaus.

### <span id="phase-3-standarddrehbuch-fur-einen-motion-comic" class="project-doc-anchor" aria-hidden="true"></span>Phase 3: Standarddrehbuch für einen Motion-Comic {#阶段3-标准漫剧剧本}

Gib für jede Szene jeder Folge den Szenenkopf, die auftretenden Figuren, die sichtbare Handlung, den Dialog, nötige OS/VO-Angaben und Tonhinweise aus. Arbeite in dieser Phase Handlung, Figuren, Emotionen und Szenen aus. Erzeuge keine Prompts zur KI-Bilderstellung für einzelne Einstellungen.

### <span id="phase-4-storyboard-produktionspaket" class="project-doc-anchor" aria-hidden="true"></span>Phase 4: Storyboard-Produktionspaket {#阶段4-分镜生产包}

Zerlege das bestätigte Drehbuch in Einstellungen und erstelle eine Kontinuitätstabelle für Figuren und Szenen. Lege für jede Einstellung Dauer, Einstellungsgröße, Perspektive, Bildkomposition, Handlung, Dialog, Soundeffekte, Anfangs- und Schlussbild sowie einen eigenen Prompt zur Bildgenerierung fest.

### <span id="phase-5-unabhangige-prufung-und-gezielte-uberarbeitung" class="project-doc-anchor" aria-hidden="true"></span>Phase 5: Unabhängige Prüfung und gezielte Überarbeitung {#阶段5-独立审查与定向修订}

Erst prüfen, dann überarbeiten. Die Prüfung meldet sachliche Fehler, unpassende Figurenzuordnungen, falsche Zeitdauern sowie Probleme mit der Auslastung einzelner Einstellungen, der Kontinuität, den Aufhängern und dem Format. Beheben Sie bei der Überarbeitung nur die in der Diagnose benannten Probleme.

## <span id="quality-rules" class="project-doc-anchor" aria-hidden="true"></span><span id="_4-stabile-regeln-fur-uberarbeitungen-zur-qualitatsverbesserung" class="project-doc-anchor" aria-hidden="true"></span>4. Stabile Regeln für Überarbeitungen zur Qualitätsverbesserung {#四、稳定的质量修订规则}

- Den Erklärungsaufwand gering halten. Bei kurzen Formaten sind Mechaniken vorzuziehen, die auf Anhieb verständlich sind, ohne den Beitrag mit langen Erklärungen zu einer komplexen Welt zu belasten.

- Richte den Konflikt am Genre und am Publikum aus. In einer Wohlfühlromanze soll er die Beziehung voranbringen und die Figuren wachsen lassen. In einer Mysterygeschichte soll er verändern, was das Publikum über das Geschehen versteht. In einem kathartischen Drama soll er Druck aufbauen und wieder lösen, statt nur für mehr dramatische Handlung zu sorgen.

- Ein Figurenbogen braucht eine Handlungskette. Ausgangspunkt, Auslöser, Entscheidung, Preis und Endpunkt müssen jeweils eine Entsprechung in der Handlung haben. Ein einziger abstrakter Schlusssatz kann sie nicht ersetzen.

- Gliedere die Episoden neu, statt die Geschichte in gleich große Abschnitte zu teilen. Lege schwächere Episoden zusammen und gib Höhepunkten und erzählerischen Auflösungen mehr Raum, damit jede Episode eine eigene Funktion hat und ihren erreichten Zustand an spätere Episoden weitergibt.

- Formuliere abstrakte literarische Sprache als Spielanweisungen. Löse bildhaft beschriebene Gefühle in sichtbare Körperhaltungen, Blickrichtungen, Gesichtsausdrücke, Handlungen und Ergebnisse auf.

- Dialogzeilen sollen natürlich klingen, ohne ihre Logik zu verlieren. Beim Umschreiben in Alltagssprache müssen die Standpunkte und die Identität der Figuren erhalten bleiben. Streiche nicht den vorherigen Kontext, den das Gespräch braucht, um verständlich zu bleiben, nur damit die Sätze kürzer werden.

- Die Logik der realen Welt hat Vorrang. Das Verhalten Erwachsener, berufliche Abläufe, räumliche Entfernungen, Informationsquellen und der Einsatz von Requisiten müssen plausibel sein. Ersetze Konflikte nicht durch kindisches Verhalten oder übertriebene Szenen.

- Das Ausgabeformat ist Teil der Inhaltsqualität. Fehlende Felder, eine falsch zugeordnete Sprecherrolle, fehlerhafte VO- oder OS-Angaben und eine falsche Gesamtdauer sind keine kleinen Formatierungsprobleme, sondern Produktionsvorfälle.

## <span id="timing-model" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-regeln-fur-dauer-und-belastung-pro-einstellung" class="project-doc-anchor" aria-hidden="true"></span>5. Regeln für Dauer und Belastung pro Einstellung {#五、时长与镜头负载规则}

1.  Dialogdauer: Rechnen Sie bei deutlich gesprochenem chinesischem Text standardmäßig mit 3,5 bis 4 chinesischen Schriftzeichen pro Sekunde. Bei Gefühlsausbrüchen, tränenerstickter Stimme oder häufigen Pausen sind es 3 bis 3,5 chinesische Schriftzeichen pro Sekunde. Berücksichtigen Sie nötige Pausen, statt nur die Zeichen zu zählen.

2.  Zeitpunkt der Handlung

- Ein einzelner Wechsel des Gesichtsausdrucks oder der Blickrichtung: etwa 1–2 Sekunden.

- Eine einzelne einfache Handlung: etwa 2–3 Sekunden.

- Zusammengesetzte Handlung mit einem Ausgangspunkt und einem Ergebnis: etwa 4–6 Sekunden.

- Bewegungen der Darstellenden, Interaktionen, Aufnehmen oder Abstellen von Requisiten oder Reaktionen mehrerer Personen: meist mehr als 5 Sekunden. Bei Bedarf in mehrere Einstellungen aufteilen.

1.  Dauer einer Einstellung. Wenn Dialog und Handlung gleichzeitig stattfinden können, muss die Einstellung mindestens so lange dauern wie der längere der beiden Vorgänge. Müssen die Handlungen nacheinander stattfinden, sind ihre Zeiten zu addieren. Für den Übergang sind zusätzlich 0.5—1 Sekunden einzuplanen. Passt eine Einstellung nicht in die vorgesehene Zeit, muss sie aufgeteilt, gekürzt oder verlängert werden. Die Gesamtdauer darf nicht verfälscht werden.

2.  Prüfung der Gesamtdauer: Gib für jede Einstellung Startzeit, Endzeit und Dauer an. Addiere die Dauer Zeile für Zeile und prüfe dann die Gesamtdauer. Weicht sie vom Ziel ab, ändere den Inhalt der Einstellungen oder die Zeitverteilung. Ändere nicht bloß den Text „Geschätzte Gesamtdauer“.

## <span id="visual-continuity" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-kontinuitatsregeln-fur-figuren-und-ki-generierte-inhalte" class="project-doc-anchor" aria-hidden="true"></span>6. Kontinuitätsregeln für Figuren und KI-generierte Inhalte {#六、角色与-aigc-连续性规则}

- Lege für jede Figur feste visuelle Merkmale fest: Altersgruppe, Statur, Gesichtszüge, Frisur, Grundkleidung, Erkennungszeichen und Farben.

- Halte für jede Szene die veränderlichen Zustände fest: Verletzungen, Flecken, Nässe, mitgeführte Requisiten, Emotionen, Positionen und Ausrichtung.

- Halte Licht, Wetter, Zeit, räumliche Anordnung und Bildrichtung innerhalb einer durchgehenden Szene konsistent.

- Jede Einstellung erfüllt nur eine visuelle Hauptaufgabe. Bei einem deutlichen Wechsel der Einstellungsgröße, einer Änderung der Figurenposition oder einer neuen Handlungsphase beginnt eine neue Einstellung.

- Verwende in Prompts zur Bilderzeugung „globale visuelle Konstanten + einstellungsspezifische Variablen“, damit sich nicht in jeder Einstellung exakt dieselben Schlüsselwörter wiederholen und der Stil nicht abdriftet.

- Beschreibe beim ersten Auftritt einer Figur ihr vollständiges Aussehen. Gib in späteren Einstellungen die Figuren-ID und die Zustandsänderungen in der jeweiligen Einstellung an, statt die Figur neu zu generieren.

## <span id="reverse-engineering-a-prompt-from-samples" class="project-doc-anchor" aria-hidden="true"></span><span id="_7-grundsatze-fur-die-ruckwartsgerichtete-prompt-erstellung" class="project-doc-anchor" aria-hidden="true"></span>7. Grundsätze für die rückwärtsgerichtete Prompt-Erstellung {#七、反向-prompt-构建原则}

1.  Prüfen Sie zuerst, ob das Beispiel selbst als Lernvorlage taugt. Leiten Sie keine Regeln aus einer Ausgabe mit offensichtlichen Fehlern ab.

2.  Ordne die Merkmale in folgende Kategorien ein: direkte Beobachtung, plausible Schlussfolgerung, zufällige Entscheidung im Beispiel, vermuteter Fehler und nicht bestimmbar.

3.  Zu jeder durch Rückanalyse abgeleiteten Regel gehören Belege aus Beispielen und ein Konfidenzwert.

4.  Wenn eine Technik im Beispielmaterial nicht vorkommt, heißt das nicht, dass sie verboten werden muss.  Eine negative Vorgabe lässt sich nur aus einer ausdrücklichen Regel, einem wiederkehrenden, konsistenten Muster der Vermeidung oder Vergleichsbelegen ableiten.

5.  Die Anzahl der Episoden, Szenen und Figuren sowie die Länge der Dialogzeilen aus einem einzelnen Beispiel lassen sich nicht direkt verallgemeinern; projektspezifische Zahlen sollten durch Variablen ersetzt werden.

6.  Der rückerschlossene Prompt muss Struktur und Fähigkeiten bewahren, ohne die konkrete Handlung des Beispiels als allgemeine Regel zu behandeln.

7.  Ein Reproduzierbarkeitstest ist erforderlich: Erzeuge ein Ergebnis mit bisher ungesehenen Eingaben derselben Art und vergleiche anschließend Struktur, Stil, Fakten, Erzähltempo und Format, statt eine wortgetreue Wiederholung zu verlangen.

8.  Die Prüfung durch einen Menschen ist ein regulärer Verfahrensschritt, keine optionale Nachbesserung.

## <span id="acceptance-checklist" class="project-doc-anchor" aria-hidden="true"></span><span id="_8-checkliste-fur-die-prompt-abnahme" class="project-doc-anchor" aria-hidden="true"></span>8. Checkliste für die Prompt-Abnahme {#八、prompt-验收清单}

- Eingabematerialien und Platzhalter sind vollständig; feststehende Fakten und variable Parameter sind getrennt.

- Die Aufgabe deckt nur eine Phase ab: Sie umfasst nicht gleichzeitig Drehbucharbeit, Storyboard-Erstellung, Prüfung und Überarbeitung.

- Es ist klar abgegrenzt, was gekürzt, umgestellt oder ergänzt werden darf.

- Es ist nachvollziehbar, was jede Figur weiß und von wem jede Dialogzeile stammt.

- Der Aufhänger ergibt sich aus der vorgegebenen Handlung, ohne Fakten zu verändern oder über den vorgegebenen Endpunkt hinauszugehen.

- Die Dauer lässt sich Einstellung für Einstellung berechnen; der Umfang von Handlung und Dialog passt zur vorgesehenen Sekundenzahl.

- Nachgelagerte Komponenten können die Ausgabefelder direkt lesen und sind nicht auf eine erklärende Vorbemerkung angewiesen.

- Sieh eine unabhängige Selbstprüfung vor und lege fest, dass bei einem Fehlschlag eine Diagnose zurückgegeben wird, statt ein bestandenes Ergebnis vorzutäuschen.

- Few-Shot-Beispiele zeigen nur das Format und die wichtigsten Umformungen, ohne die Generierung durch lange Passagen mit konkreten Antworten zu verfälschen.

- Faktenbehauptungen mit hohem Risiko, Urheberrecht, Einhaltung der Plattformvorgaben und Beschränkungen bei der Produktion KI-generierter Inhalte werden gesondert geprüft.

## <span id="asset-record" class="project-doc-anchor" aria-hidden="true"></span><span id="_9-empfehlungen-zur-projektintegration" class="project-doc-anchor" aria-hidden="true"></span>9. Empfehlungen zur Projektintegration {#九、项目集成建议}

Für jede Prompt-Ressource empfiehlt es sich, die Prompt-ID, die Version, die Erstellungsphase, die eingelesenen Eingaben, die geschriebenen Felder, die feststehenden Fakten, die variablen Parameter, die Verbote, das Ausgabeschema, die Abnahmeregeln, die Fehlerkategorien, die Testfälle und den Versionsverlauf zu dokumentieren. So lässt sich der Prompt als wartbare Komponente des Arbeitsablaufs behandeln statt als langer Text, dessen Änderungen sich nicht nachverfolgen lassen.
