<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="fiction-prompt-system-index-and-invocation-routes" class="project-doc-anchor" aria-hidden="true"></span><span id="prompt-system-fur-romane-gesamtverzeichnis-und-aufrufablauf" class="project-doc-anchor" aria-hidden="true"></span>Prompt-System für Romane: Gesamtverzeichnis und Aufrufablauf {#小说-prompt-体系总目录与调用路线}
::: tip Migrationsquelle
Diese Seite wurde aus den ursprünglichen Word-Prompt-Ressourcen nach Markdown migriert. Aufbau, Begriffe, Tabellen und Beispiele des Originals wurden dabei so weit wie möglich beibehalten. Die Prompts hier sind Materialien für die kreative Arbeit und methodische Hilfen, nicht die einzigen Ausführungsvorlagen im aktuellen StoryForge-Code. Maßgeblich für das tatsächliche Produktverhalten sind das aktuelle Repository und die aktuelle Benutzeroberfläche.
:::




Dieses Verzeichnis bündelt direkt einsetzbare Prompts für alle Phasen des fiktionalen Schreibens und bietet Anleitungen zu ihrer Nutzung für lange und kurze Erzählungen, Fortsetzungsgeschichten und Werke verschiedener Genres. Die Kernsammlung umfasst 3 Methodendokumente, 30 Prompt-Dokumente nach Phase und Genre sowie 118 direkt einsetzbare Prompt-Einheiten.

## <span id="forge-writing-workshop-start-with-one-concrete-problem" class="project-doc-anchor" aria-hidden="true"></span><span id="storyforge-schreibwerkstatt-mit-einem-konkreten-problem-beginnen" class="project-doc-anchor" aria-hidden="true"></span>StoryForge-Schreibwerkstatt: Mit einem konkreten Problem beginnen {#熔炉写作工坊-从一个具体问题开始}

Es gibt 28 zusätzliche originelle Werkstattvorlagen in der App zur Ergänzung des Haupttextentwurfs, teilweiser Überarbeitungen und Reduzierung des KI-Geschmacks. Öffnen Sie 'Prompt-Bibliothek', wählen Sie 'Schmiede-Schreibwerkstatt' im Geltungsbereich oder suchen Sie nach 'Fortsetzung', 'Dialog', 'KI-Geschmack entfernen'. Neue Vorlagen sind standardmäßig deaktiviert und beeinflussen keine vorhandenen Auswahlen.

- Bisher nur eine Idee: Wähle „Mit einem Satz starten“. Du musst keine vollständigen Figurenprofile oder Angaben zur Welt ausfüllen.
- Bereit zum Schreiben: Wähle „Szenenkarte“ oder „Szenenweise schreiben“ und gib das Ziel an und wo der Text enden soll.
- Der Stil klingt mechanisch: Wähle zuerst „KI-Stil-Check“, um die Probleme zu finden. Wähle dann nach Bedarf eine behutsame, originalgetreue Überarbeitung oder arbeite gezielt an Satzgruppen, Details oder Dialogen. Du musst nicht alles ausführen.
- Ein Kapitel ist fertig: Wähle „Präzise Übergabe“, prüfe, was die Figuren wissen und was tatsächlich geschehen ist, und fahre dann mit dem nächsten Kapitel fort.
- Bereit zur Veröffentlichung: Nutze die Blindleseprüfung und die Werkzeuge für Buchtitel und Kurzbeschreibung, um zu prüfen, ob du mehr versprichst, als die Geschichte einlöst.

Wähle im Workflow-Knoten das passende Prompt-Modul, gib unter „Vorlage für diesen Knoten“ den Namen an und trage dein Material ein. Wenn du die Ausgabe eines vorgelagerten Knotens verbindest, setze die Zielvariable auf `text`. Diese Werkstattvorlagen verarbeiten nur das Material, das du ausdrücklich bereitstellst. Sie lesen nicht automatisch das gesamte Werk. Unter „Anweisungen für die KI“ kannst du Schreibstil, unveränderliche Fakten und Zeichenzahl angeben.

Nach der Aktivierung in der Bibliothek lassen sich die vier Vorlagen „Text weniger nach KI klingen lassen ·“ auch im gleichnamigen Werkzeug für den Haupttext verwenden. Sie geben nur den überarbeiteten Haupttext zurück. Vorlagen für Diagnosen, Stilanalysen und ähnliche Aufgaben liefern Berichte und sollten im Arbeitsablauf separat ausgeführt werden. Du kannst die Vorlagen nach „Meine Vorlagen“ klonen und anschließend ihre Anforderungen umformulieren. Einen Text weniger nach KI klingen zu lassen bedeutet, den Ausdruck zu verbessern – nicht, KI-Erkennung zu umgehen oder den eigenen Stil des Autors zu ersetzen.

## <span id="_1-read-first" class="project-doc-anchor" aria-hidden="true"></span><span id="_1-vor-der-verwendung-lesen" class="project-doc-anchor" aria-hidden="true"></span>1. Vor der Verwendung lesen {#一、使用前先读}

1.  [Gesamtplan: Phasen des Romanschreibens und Prompt-System](https://www.kdocs.cn/wiki/l/0lcaOQZ5TDCnm7)

2.  [Methodische Grundlagen: Prinzipien der Prompt-Gestaltung für das Romanschreiben](https://www.kdocs.cn/wiki/l/0lcnWdWlcvxF0Y)

3.  [Qualitätsstandards: Aufbau von Prompt-Ressourcen, Qualitätsprüfpunkte und Tests](https://www.kdocs.cn/wiki/l/0lcjNuozzqZhuT)

4.  [Anleitung: Prompts zum Romanschreiben in StoryForge aufrufen](https://www.kdocs.cn/wiki/l/0lci69zHlY9GkZ)

## <span id="_2-project-definition-and-story-core" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-projektstart-und-kern-der-geschichte" class="project-doc-anchor" aria-hidden="true"></span>2. Projektstart und Kern der Geschichte {#二、立项与故事核心}

|          |                                                                        |                                   |                                |
|----------|------------------------------------------------------------------------|-----------------------------------|--------------------------------|
| **Phase** | **Dokument** | **Wann verwenden?** | **Wichtigste Ergebnisse** |
| P00 | [Briefing zum Schreibauftrag und Analyse der Lücken](https://www.kdocs.cn/wiki/l/0lcvKwfPJwKHzX) | Es gibt nur verstreute Ideen oder widersprüchliche Anforderungen | Schreibbriefing, zentrale Vorgaben und offene Entscheidungen |
| P01 | [Gemischtes Material sichten und Karten für originelle Ideen erstellen](https://www.kdocs.cn/wiki/l/0lce4t4aMBDEXR) | Du hast viele Inspirationen, Referenzmaterialien oder Roh-Prompts gesammelt | Originelle Ideenbausteine, Gruppen und Kombinationsansätze |
| P02 | [Stoff, Versprechen an die Leserschaft und Abgrenzung](https://www.kdocs.cn/wiki/l/0lckAt1Kt5Lcju) | Du musst klären, an wen sich das Werk richtet und welches Erlebnis es bietet | Zentrales Versprechen, Genregrenzen und Mittel zur Abgrenzung |
| P03 | [Konzeptauswahl und Belastungstest der Prämisse](https://www.kdocs.cn/wiki/l/0lcv5vujtgLxtN) | Es gibt mehrere Geschichtenideen oder der Kern der Geschichte ist noch nicht gefestigt | Vergleich der Ansätze, Belastungstest und Kern der Geschichte |
| P08 | [Strukturmodell wählen und Wendepunkte für das ganze Buch planen](https://www.kdocs.cn/wiki/l/0lcgOj5DpfxyOR) | Der Kern der Geschichte steht fest und du willst das ganze Buch planen | Strukturwahl, zentrale Wendepunkte und rückblickende Prüfung des Endes |

Empfohlene Aufrufreihenfolge: P00 → P01 (wenn Material vorhanden ist) → P02 → P03 → P08. Wenn du in einer beliebigen Phase feststellst, dass sich eine Voraussetzung geändert hat, kannst du zurückgehen und Änderungen vornehmen. Du musst nicht alles in einem Durchgang abschließen.

## <span id="_3-research-world-character-and-plot-engine" class="project-doc-anchor" aria-hidden="true"></span><span id="iii-recherche-welt-figuren-und-handlungsmotor" class="project-doc-anchor" aria-hidden="true"></span>III. Recherche, Welt, Figuren und Handlungsmotor {#三、研究、世界、人物与剧情发动机}

| | | | |
|---|---|---|---|
| **Phase** | **Dokument** | **Anzahl der Prompts** | **Hauptzwecke** |
| P04 | [Werkzeugkasten für Faktengrenzen und Recherche beim Schreiben](https://www.kdocs.cn/wiki/l/0lcsPjwj2jXbUp) | 3 | Recherchefragen, Klärung von Sachfragen, Fakten in Handlung umsetzen |
| P05 | [Werkzeugkasten für kausalen Weltenbau und Konsistenz](https://www.kdocs.cn/wiki/l/0lciJZgiDGrjSI) | 4 | Minimale Welt, Ursache-Wirkungs-Ketten, Alltagsdetails, Prüfung auf Lücken |
| P06 | [Werkzeugkasten für Figurenmotivation, Beziehungen und Entwicklungsbögen](https://www.kdocs.cn/wiki/l/0lcnVCh5mVZq2l) | 4 | Figurenmotivation, Gegnerschaften, Netzwerk der Nebenfiguren, Stand je Phase |
| P07 | [Werkzeugkasten für Konflikteskalation, Informationsenthüllung und verflochtene Handlungsstränge](https://www.kdocs.cn/wiki/l/0lchvAc71vXh2t) | 4 | Handlungsmotor, Eskalation, Informationsmatrix, Aufeinanderprallen von Handlungssträngen |

Welt, Figuren und Handlung können in einem Kreislauf zusammenwirken: Die Bedingungen in der Welt verändern die Entscheidungen der Figuren, diese Entscheidungen verändern die Folgen der Ereignisse, und die neuen Folgen führen wiederum dazu, dass Welt und Plan überarbeitet werden.

## <span id="_4-length-and-delivery-branches" class="project-doc-anchor" aria-hidden="true"></span><span id="iv-umfang-und-auslieferungszweige" class="project-doc-anchor" aria-hidden="true"></span>IV. Umfang und Auslieferungszweige {#四、篇幅与交付分支}

- Lange Erzählung: [Erzählversprechen auf Bandebene, mehrere Handlungsstränge und Mittelteil](https://www.kdocs.cn/wiki/l/0lclzQxBupSgH2), 4 Prompts.

- Kurze Erzählung: [Einheit der Wirkung, Verdichtung und Schluss](https://www.kdocs.cn/wiki/l/0lcaficbEhnJ0q), 4 Prompts.

- Zusatzebene für Fortsetzungsgeschichten: [Ertrag für die Lesenden, Einschnittstellen und Produktion](https://www.kdocs.cn/wiki/l/0lcuWWvLPvKY5r), 4 Prompts, nur für Fortsetzungsgeschichten aktiviert.

Wähle entweder eine lange oder eine kurze Erzählung als Hauptstruktur. Die Veröffentlichung in Folgen ist eine zusätzliche Produktionsebene, keine dritte Erzählstruktur.

## <span id="_5-chapters-prose-and-continuity" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-kapitel-szenen-haupttext-und-kontinuitat" class="project-doc-anchor" aria-hidden="true"></span>5. Kapitel, Szenen, Haupttext und Kontinuität {#五、章场、正文与连续性}

1.  [P10 Kapitelfunktion, Wendepunkte in Szenen und Emotionen](https://www.kdocs.cn/wiki/l/0lco2UQN2VkW8B): 5 Prompts, darunter die Gestaltung von Kapiteltiteln.

2.  [P11 Erstes Kapitel, Weiterschreiben, Dialog, Handlung und Erzählung](https://www.kdocs.cn/wiki/l/0lcowtLGm5Uaiw): 6 Prompts.

3.  [P12 Kapitelgedächtnis, Fakten, Zustand, Zeitachse und Vorausdeutungen](https://www.kdocs.cn/wiki/l/0lcb9Pb2ZYmLZG): 6 Prompts.

Empfohlener Ablauf: Kapitelaufgabe → Szenenkarten → Manuskripttext → Kapitelgedächtnis und Zustandsänderungen → Planabgleich → nächstes Kapitel. Pflegen Sie die Kontinuitätsinformationen nach der Bestätigung jedes Kapitels, statt sie erst nach Abschluss des ganzen Buchs nachzutragen.

## <span id="_6-revision-and-reader-validation" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-uberarbeitung-und-validierung-durch-leser" class="project-doc-anchor" aria-hidden="true"></span>6. Überarbeitung und Validierung durch Leser {#六、修订与读者验证}

|          |                                                                                |               |                                      |
|----------|--------------------------------------------------------------------------------|---------------|--------------------------------------|
| **Phase** | **Dokument** | **Anzahl der Prompts** | **Anwendungshinweise** |
| P13 | [Entwicklungslektorat, Kausalität, Figuren und Enden](https://www.kdocs.cn/wiki/l/0lcrcINW2KGfVl) | 5 | Zuerst Probleme auf der Handlungsebene angehen; erst diagnostizieren, dann umschreiben |
| P14 | [Szenen, Dialoge, Perspektive, Erzähltempo und gezieltes Umschreiben](https://www.kdocs.cn/wiki/l/0lcoTlvRqcNpQc) | 6 | Klar festlegen, was geändert werden darf |
| P15 | [Blindlektüre des ersten Kapitels, Einlösen von Erwartungen und simuliertes Betalesen](https://www.kdocs.cn/wiki/l/0lcn1jW5gNO3Zj) | 5 | Mögliche Probleme beim Lesen erkennen, nicht die Rückmeldungen echter Leser ersetzen |

Empfohlene Reihenfolge: P13 → nach dem gewählten Vorgehen neu strukturieren → P14 → P15 → bestätigte Probleme gezielt überarbeiten.

## <span id="_7-packaging-and-prompt-management" class="project-doc-anchor" aria-hidden="true"></span><span id="_7-paketierung-und-prompt-verwaltung" class="project-doc-anchor" aria-hidden="true"></span>7. Paketierung und Prompt-Verwaltung {#七、包装与-prompt-管理}

- [P16 Buchtitel, Kurzbeschreibungen, Synopsen, Tags und Einreichungen](https://www.kdocs.cn/wiki/l/0lcoiRJH3ih5wT): 5 Prompts.

- [P17 Laufüberprüfung, Bewertung und Prompt-Generierung](https://www.kdocs.cn/wiki/l/0lchNxFtsnUcEG): 5 Prompts.

Eine spoilerfreie Einführung und eine vollständige Handlungszusammenfassung erfüllen unterschiedliche Zwecke und können einander nicht ersetzen. Neue Prompt-Versionen sollten anhand mehrerer Arten von Beispielen überprüft werden.

## <span id="_8-genre-specialties" class="project-doc-anchor" aria-hidden="true"></span><span id="_8-typspezifische-themen" class="project-doc-anchor" aria-hidden="true"></span>8. Typspezifische Themen {#八、类型专项}

| | | | |
|---|---|---|---|
| **Typ** | **Dokument** | **Anzahl der Prompts** | **Worauf es beim Einsatz ankommt** |
| Fair-Play-Krimi | [Lösung, Hinweise, falsche Fährten und Auflösung](https://www.kdocs.cn/wiki/l/0lcnEVcYBznb7n) | 5 | Die Lesenden haben Zugang zu den entscheidenden Beweisen |
| Liebesgeschichten | [Beziehungen, Anziehung, Hindernisse, Nähe und Ausgang](https://www.kdocs.cn/wiki/l/0lcfRKxjIgrIrX) | 5 | Zwischen Liebesromanen als Genre, Liebe als Thema und romantischen Nebenhandlungen unterscheiden |
| Figurenaufstieg | [Fähigkeiten, Ressourcen, Herausforderungen und Kosten](https://www.kdocs.cn/wiki/l/0lcv0YybfYKSHC) | 5 | Fortschritte spürbar machen, zeigen, wie sie erworben werden, und neue Grenzen einführen |
| Historische Fiktion | [Historische Bezugspunkte, Zeitkolorit und erfundene Geschichte](https://www.kdocs.cn/wiki/l/0lccHlCMH3NYnz) | 4 | Gesicherte Fakten, Streitfragen, Überlieferungslücken und Fiktion unterscheiden |
| Science-Fiction | [Neue Prämissen, technische Grenzen und Folgen für die Menschen](https://www.kdocs.cn/wiki/l/0lcm1MJQ5bLb8g) | 4 | Institutionen und Entscheidungen der Figuren aus der Prämisse ableiten |
| Fantasy | [Regeln der Magie, Mythen und Kulturen sowie Spektakel](https://www.kdocs.cn/wiki/l/0lchpKyA82DFlc) | 4 | Eine geheimnisvolle Atmosphäre macht Konsequenzen nicht beliebig |
| Ensemble | [Mehrere Perspektiven, Gewichtung der Figuren und Informationspuzzle](https://www.kdocs.cn/wiki/l/0lcn9SOEsHgbLD) | 4 | Zentrale Perspektiven sind unersetzlich; nicht allen Figuren gleich viel Raum geben |
| Realistische und literarische Fiktion | [Alltagsdruck, zurückhaltende Handlung und offene Deutung](https://www.kdocs.cn/wiki/l/0lcvFd9VoYW491) | 4 | Auch eine zurückhaltende Handlung braucht Veränderung; Figuren sind keine bloßen Sprachrohre für Themen |
| Horror | [Bedrohung, Unbekanntes, Eskalation und nachwirkendes Grauen](https://www.kdocs.cn/wiki/l/0lcsscDZtivhaA) | 4 | Das Unbekannte hat Grenzen; Eskalation bedeutet mehr als nur mehr Blut |
| Komödie | [Kontraste, Missverständnisse, Timing und Würde der Figuren](https://www.kdocs.cn/wiki/l/0lcosuQedGg5Ew) | 4 | Figuren folgen ihrer eigenen Logik; sie werden nicht für eine Pointe dümmer gemacht |

Genrespezifische Vorgaben decken nur die Schreibregeln des jeweiligen Genres ab. Die Projektregeln des Autors haben stets Vorrang. Lege für ein Werk mit mehreren Genres ein zentrales Versprechen fest und lade bei Bedarf wenige ergänzende Genres.

## <span id="_9-shortest-usable-routes" class="project-doc-anchor" aria-hidden="true"></span><span id="_9-kurzester-gangbarer-weg" class="project-doc-anchor" aria-hidden="true"></span>9. Kürzester gangbarer Weg {#九、最短可用路线}

- Vollständiges Manuskript einer langen Erzählung: P00 → P02 → P03 → P05/P06/P07 → P08 → P09L → Schleife P10/P11/P12 → P13/P14/P15 → P16.

- Lange Erzählung in Fortsetzungen: der obige Ablauf plus P09R. Ordnen und bewerten Sie die Rückmeldungen der Leserschaft, bevor Sie über eine Änderung der Gliederung entscheiden.

- Kurze Erzählung: P00 → P01/P03 → P09S → P10 (gekürzt) → P11 → P14/P15 → P16.

- Bestehende Überarbeitung des gesamten Manuskripts: P13 → Kontinuitätsprüfung P12 → P14 → P15 → P16.

## <span id="_10-usage-principles" class="project-doc-anchor" aria-hidden="true"></span><span id="_10-nutzungsgrundsatze" class="project-doc-anchor" aria-hidden="true"></span>10. Nutzungsgrundsätze {#十、使用原则}

1.  Führe nicht gleichzeitig mehrere Generierungsprompts aus, die denselben Zielfakt ändern würden.

2.  Der Autor bestätigt zuerst das Diagnoseergebnis, bevor es in den Überarbeitungs-Prompt aufgenommen wird.

3.  Genreregeln und Strategien für die Fortsetzungserzählung dürfen bereits geschriebene Fakten und ausdrückliche Entscheidungen des Autors nicht außer Kraft setzen.

4.  Leite aus dem Referenzmaterial nur gestalterische Verfahren ab. Übernimm weder Eigennamen noch unverwechselbare Ausdrucksweisen in das fertige Werk.

5.  Vor jedem Schreibvorgang den ursprünglichen Entwurf, die Prompt-Version, einen Schnappschuss der Eingaben und den Nachweis der Annahme beibehalten.
