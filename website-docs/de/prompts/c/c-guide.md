<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="using-fiction-prompts-in-storyforge" class="project-doc-anchor" aria-hidden="true"></span><span id="so-werden-prompts-fur-romane-in-storyforge-eingesetzt" class="project-doc-anchor" aria-hidden="true"></span>So werden Prompts für Romane in StoryForge eingesetzt {#小说-prompt-在-storyforge-中的调用方式}
::: tip Herkunft der Inhalte
Diese Seite wurde aus den ursprünglichen Prompt-Materialien im Word-Format nach Markdown übertragen. Struktur, Terminologie, Tabellen und Beispiele wurden möglichst originalgetreu beibehalten. Die Prompts dienen als kreative Ressourcen und Methodenmaterial; sie sind nicht mit den alleinigen Laufzeitvorlagen im aktuellen StoryForge-Code gleichzusetzen. Maßgeblich für das tatsächliche Produktverhalten sind das aktuelle Repository und die Benutzeroberfläche.
:::




Diese Anleitung zeigt, wie du das Prompt-System für Romane im praktischen StoryForge-Workflow einsetzt. Jede Phase folgt dem Ablauf „Material vorbereiten → Prompt ausführen → Ergebnis prüfen → zur Übernahme auswählen“, damit nicht ein einziger Generierungsvorgang alle kreativen Entscheidungen überschreibt.

## <span id="_1-three-project-parameters" class="project-doc-anchor" aria-hidden="true"></span><span id="_1-vor-beginn-drei-projektparameter-festlegen" class="project-doc-anchor" aria-hidden="true"></span>1. Vor Beginn drei Projektparameter festlegen {#一、开始前确定三个项目参数}

1.  **Längenmodus**: lange Erzählung, kurze Erzählung oder kurze bis mittellange Erzählung.

2.  **Lieferform**: vollständiges Manuskript, Ausarbeitung in Einzelbänden oder fortlaufende Serie.

3.  **Auf ein Hauptgenre festlegen**: Wähle ein Hauptgenre und nutze die anderen als Ergänzung. Lade nicht alle Regeln gleichzeitig.

Diese drei Parameter bestimmen, welche Prompts als Nächstes aufgerufen werden müssen, wie viel Kontext vorzubereiten ist und welche Regeln nicht in das aktuelle Werk aufgenommen werden sollen.

## <span id="_2-stages-and-workspaces" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-zuordnung-von-phasen-zu-arbeitsbereichen" class="project-doc-anchor" aria-hidden="true"></span>2. Zuordnung von Phasen zu Arbeitsbereichen {#二、阶段与工作区对应}

|                 |                                |                                |                                |
|-----------------|--------------------------------|--------------------------------|--------------------------------|
| **Phase** | **In StoryForge vorbereiten** | **Wichtigste Prompt-Ergebnisse** | **Vor der Übernahme prüfen** |
| P00 Kreativbriefing | Projektidee, Umfang, Genre, Tabuthemen | Briefing zum Schreibauftrag, offene Entscheidungen | Gibt das Briefing die Ziele des Autors genau wieder? |
| P01 Inspiration ordnen | Inspirationsnotizen, Referenzmaterial, Bildmotive und Fragmente | Karten mit eigenständigen Ideen, Ansätze zum Kombinieren | Bleiben die Mechanismen erhalten, ohne dass die Quellen an ihren typischen Merkmalen erkennbar bleiben? |
| P02 Werk positionieren | Genre, Zielpublikum, angestrebtes Leseerlebnis | Leseversprechen, Mechanismen zur Abgrenzung | Ist das Versprechen konkret und einlösbar? |
| P03 Erzählkern | Mögliche Konzepte, Figurenideen, Weltentwürfe | Zentraler Konflikt, Erzählprämisse, thematische Frage | Kann der Erzählkern immer wieder Entscheidungen und Folgen hervorbringen? |
| P04 Recherche für das Werk | Recherchefragen, Regeln der Welt, Anforderungen an die Fakten | Faktische Grenzen, nutzbare Bedingungen, Auswirkungen auf die Handlung | Sind gesicherte Fakten von kreativen Annahmen getrennt? |
| P05 Weltenbau | Erzählkern, Geografie, Institutionen, Regeln für Fähigkeiten | Ursache-Wirkungs-Ketten in der Welt, Details des Alltags, Einschränkungen | Beeinflusst die Weltgestaltung tatsächlich die Entscheidungen der Figuren? |
| P06 Figurensystem | Erzählkern, Druck aus der Welt, Figurenentwürfe | Beweggründe, Beziehungen, Entwicklungsbögen und Zustände je Phase | Wird die Charakterisierung durch das Verhalten der Figuren belegt? |
| P07 Handlungsmotor | Figurenziele, Konfliktbedingungen, Handlungsstränge | Eskalationsstufen, Informationsmatrix, Zusammenstöße von Handlungssträngen | Entsteht die Eskalation aus Entscheidungen statt aus Zufällen? |
| P08 Gesamtstruktur des Buchs | Erzählkern, Figurenbögen, Richtung des Schlusses | Wendepunkte im ganzen Buch, Höhepunkt und Weg zur Einlösung der aufgebauten Erwartungen | Dient die Struktur dieser konkreten Geschichte? |
| P09 Planung nach Umfang | Gesamtstruktur des Buchs, Veröffentlichungsform | Bandgliederungen für lange Erzählungen, Verdichtung für kurze Erzählungen oder Fortsetzungsplan | Sind nur die Regeln für den jeweiligen Umfang aktiviert? |
| P10 Kapitel- und Szenenplanung | Funktion des Kapitels, Figurenzustände, Vorausdeutungen und Emotionen | Kapitelaufgaben, Szenenkarten, Kapiteltitel | Bewirkt jede Szene eine klare Veränderung? |
| P11 Manuskript schreiben | Kapitelgliederung, Feingliederung, Kontinuitätsinformationen und Schreibstil | Erstes Kapitel, Fortsetzung, Dialog, Handlung und Erzähltext | Werden etablierte Fakten im Text und Figurenzustände eingehalten? |
| P12 Kontinuität pflegen | Text dieses Kapitels und etablierte Fakten | Zusammenfassung, Übergabe, Zustandsänderungen, Zeitleiste | Ist jede Veränderung im Text belegt? |
| P13 Strukturelle Überarbeitung | Gesamtgliederung, Zusammenfassungen, Manuskripttext und Fakten | Strukturdiagnose, Prioritäten und Plan für den Umbau | Werden die Probleme vor dem Umschreiben bestätigt? |
| P14 Sprachliche Überarbeitung | Ausgewählter Text, Überarbeitungsziele, Stilregeln | Überarbeitung von Szenen, Dialog, Perspektive und Erzähltempo | Gehen die Änderungen über den zulässigen Rahmen hinaus? |
| P15 Leservalidierung | Erstes Kapitel, Auszüge, Genreversprechen | Entwicklung des Verständnisses, Abweichungen von Erwartungen und Leserisko | Werden simulierte Einschätzungen als Risiken statt als Fakten behandelt? |
| P16 Aufbereitung und Auslieferung | Erzählkern, Gliederung und Kapitelzusammenfassungen | Buchtitel, Kurzbeschreibung, Inhaltsangabe, Schlagwörter | Vermittelt die Aufbereitung ein zutreffendes Versprechen, ohne zu viel vorwegzunehmen? |
| P17 Prompt-Verwaltung | Prompts, Eingaben und Ausgaben, übernommene Fassungen und Feedback | Auswertung von Durchläufen, Versionsvergleiche und Tests | Stützen mehrere Arten von Beispielen den Wechsel zur nächsten Version? |

## <span id="_3-minimum-prose-context" class="project-doc-anchor" aria-hidden="true"></span><span id="iii-mindestinformationspaket-fur-das-schreiben-des-haupttexts" class="project-doc-anchor" aria-hidden="true"></span>III. Mindestinformationspaket für das Schreiben des Haupttexts {#三、正文写作需要的最小信息包}

Bei der Generierung des Kapiteltexts zuerst Material vorbereiten, das für dieses Kapitel unmittelbar relevant ist:

1.  Ziele und detaillierte Gliederung dieses Kapitels.

2.  Gleiche das Ende des vorherigen Kapitels und den Kapitelübergang mit dem Plan des vorherigen Kapitels ab.

3.  Zusammenfassungen der jüngsten Kapitel und für dieses Kapitel relevante Textstellen aus weiter entfernten Teilen des Manuskripts.

4.  Auftretende Figuren, Beziehungen, aktueller Zustand und bestätigte Fakten.

5.  Für dieses Kapitel relevante Weltregeln, Orte, Gegenstände und Einschränkungen von Fähigkeiten.

6.  Vorausdeutungen und Handlungsstränge, die weiterentwickelt oder nicht vorzeitig aufgelöst werden sollen.

7.  Zeitliche Einordnung, Reihenfolge der Handlungen und Besitz wichtiger Gegenstände.

8.  Die Vorgaben des Autors zum Schreibstil und gegebenenfalls Beispiele dafür, wie die Figuren sprechen.

Wenn zu viele Informationen vorliegen, ordne sie nach ihrer Relevanz für das aktuelle Kapitel, der Sicherheit der Fakten und den Folgen eines Fehlers. Behalte nicht einfach nur den neuesten Text und packe auch nicht wahllos das gesamte Werk in einen einzigen Aufruf.

## <span id="_4-four-prompt-types" class="project-doc-anchor" aria-hidden="true"></span><span id="_4-umgang-mit-den-vier-prompt-typen" class="project-doc-anchor" aria-hidden="true"></span>4. Umgang mit den vier Prompt-Typen {#四、四类-prompt-的处理方式}

### <span id="generation" class="project-doc-anchor" aria-hidden="true"></span><span id="generativer-typ" class="project-doc-anchor" aria-hidden="true"></span>Generativer Typ {#生成型}

Zunächst werden Vorschläge erstellt und anschließend auf Struktur, Fakten und Format geprüft. Der Autor entscheidet, welche er übernimmt. Das gilt für die Grundidee der Geschichte, die Weltgestaltung, Figuren, Gliederungen und den Erzähltext.

### <span id="extraction" class="project-doc-anchor" aria-hidden="true"></span><span id="extraktiver-typ" class="project-doc-anchor" aria-hidden="true"></span>Extraktiver Typ {#抽取型}

Verlange, dass sich jedes Ergebnis anhand von Belegen im Haupttext nachvollziehen lässt, und liste Widersprüche separat auf. Gilt für Kapitelzusammenfassungen, Figurenzustände, Gegenstände, Zeitleisten und Vorausdeutungen.

### <span id="diagnosis" class="project-doc-anchor" aria-hidden="true"></span><span id="diagnosetyp" class="project-doc-anchor" aria-hidden="true"></span>Diagnosetyp {#诊断型}

Standardmäßig werden nur Probleme, Belege, Auswirkungen und Lösungsansätze ausgegeben. Fakten der Geschichte werden nicht direkt geändert. Geeignet für das Strukturlektorat, Kontinuitätsprüfungen und die Validierung durch Leser.

### <span id="revision" class="project-doc-anchor" aria-hidden="true"></span><span id="uberarbeitungstyp" class="project-doc-anchor" aria-hidden="true"></span>Überarbeitungstyp {#修订型}

Bewahre den ursprünglichen Entwurf auf, lege die Überarbeitungsziele und den zulässigen Änderungsumfang fest und vergleiche anschließend die Fassungen vor und nach der Überarbeitung, bevor du die Übernahme bestätigst. Geeignet für grundlegende Umstrukturierungen, das Umschreiben von Szenen und sprachliche Überarbeitungen.

## <span id="_5-recommended-routes" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-empfohlene-aufrufreihenfolge" class="project-doc-anchor" aria-hidden="true"></span>5. Empfohlene Aufrufreihenfolge {#五、推荐调用路线}

### <span id="new-longform" class="project-doc-anchor" aria-hidden="true"></span><span id="neue-lange-erzahlung-erstellen" class="project-doc-anchor" aria-hidden="true"></span>Neue lange Erzählung erstellen {#新建长篇}

P00 → P02 → P03 → P05/P06/P07 in Schleife → P08 → P09L → P10/P11/P12 in Schleife → P13/P14/P15 → P16

### <span id="serial-longform" class="project-doc-anchor" aria-hidden="true"></span><span id="lange-erzahlung-in-fortsetzungen" class="project-doc-anchor" aria-hidden="true"></span>Lange Erzählung in Fortsetzungen {#连载长篇}

Aktivieren Sie P09R im Ablauf für lange Erzählungen. Die Parameter für die Veröffentlichung in Fortsetzungen beeinflussen nur die erzählerischen Belohnungen für die Leserschaft, die Schnittstellen zwischen Folgen und den Produktionsrhythmus. Sie setzen weder die Figurenlogik noch die Weltregeln oder die im Haupttext festgelegten Tatsachen außer Kraft.

### <span id="short-fiction" class="project-doc-anchor" aria-hidden="true"></span><span id="kurze-erzahlung" class="project-doc-anchor" aria-hidden="true"></span>Kurze Erzählung {#短篇}

P00 → P01/P03 → P09S → P10 (Kurzfassung) → P11 → P14/P15 → P16

### <span id="existing-prose-revision" class="project-doc-anchor" aria-hidden="true"></span><span id="vorhandenen-manuskripttext-uberarbeiten" class="project-doc-anchor" aria-hidden="true"></span>Vorhandenen Manuskripttext überarbeiten {#已有正文修订}

P13 Gesamtdiagnose → P12 Kontinuitätsprüfung → P14 Gezielte Überarbeitung → P15 Validierung durch Probelesen → P16 Zusammenstellung

## <span id="_6-adoption-principles" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-grundsatze-fur-die-ubernahme-von-ergebnissen" class="project-doc-anchor" aria-hidden="true"></span>6. Grundsätze für die Übernahme von Ergebnissen {#六、结果采纳原则}

1.  Bestätigte Fakten aus dem Haupttext haben Vorrang vor älteren Plänen und Genrekonventionen.

2.  Ausdrückliche Entscheidungen der Autorin oder des Autors haben Vorrang vor KI-Vorschlägen.

3.  Bestätige strukturierte Ergebnisse getrennt nach Zielbereich, etwa Figuren, Beziehungen, Vorausdeutungen oder Zeitlinie, statt mehrere Bereiche gleichzeitig mit einem einzigen Freitextabschnitt zu ändern.

4.  Widersprüchliche, fehlende oder unsichere Angaben werden zuerst überprüft; sie werden nicht automatisch ergänzt und als Tatsachen behandelt.

5.  Bewahre die ursprünglichen Fassungen des Haupttexts und wichtiger Details der Erzählwelt auf, bevor du Änderungen zurückschreibst, damit du sie vergleichen und rückgängig machen kannst.

6.  Bei Werken mit mehreren Welten, Zeitlinien oder Perspektiven musst du bestätigen, dass das Ergebnis der richtigen Welt, dem richtigen Zeitraum und dem richtigen Figurenkreis zugeordnet ist.

## <span id="_7-common-mistakes" class="project-doc-anchor" aria-hidden="true"></span><span id="_7-haufige-fehler" class="project-doc-anchor" aria-hidden="true"></span>7. Häufige Fehler {#七、常见错误}

- Kapitel direkt stapelweise generieren, bevor der Kern der Geschichte feststeht.

- Sämtliches Material zur Welt, zu den Figuren und zur Vorgeschichte wahllos in jeden Aufruf zur Generierung des Manuskripttexts packen.

- Mehrere Aufgaben gleichzeitig ausführen, die dieselbe Figur oder dasselbe Kapitel ändern.

- Übernimm Diagnoseempfehlungen direkt als Fakten in das Projekt.

- Die Regeln für lange Erzählungen, kurze Erzählungen und Fortsetzungsgeschichten sind gleichzeitig aktiviert.

- Nur prüfen, ob der Text gut geschrieben ist, nicht aber die Kausalität, die Kontinuität oder die Zuordnung der Felder zu ihren Datensätzen.

- Nach der Überarbeitung des Haupttexts den Zustand der Figuren, die Zeitleiste und die weiteren Pläne nicht aktualisieren.

## <span id="_8-completion-standard" class="project-doc-anchor" aria-hidden="true"></span><span id="_8-abschlusskriterien" class="project-doc-anchor" aria-hidden="true"></span>8. Abschlusskriterien {#八、完成标准}

Ein Prompt-Aufruf ist erst abgeschlossen, wenn der Eingabebereich klar und das Ausgabeformat vollständig ist, keine Fakten unbefugt geändert wurden, Konflikte gekennzeichnet sind, das Ergebnis zum richtigen Projektbereich gehört, der Autor über Annahme oder Verwerfen entschieden hat und die für spätere Schritte benötigten Informationen entsprechend aktualisiert wurden.
