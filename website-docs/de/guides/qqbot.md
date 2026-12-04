---
title: Anleitung zum StoryForge-Bot
description: Historische Nutzungsdokumentation zum eingestellten QQ-Gruppenbot
lastVerified: 2026-12-02
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->

# <span id="storyforge-qq-bot-guide" class="project-doc-anchor" aria-hidden="true"></span><span id="anleitung-zum-storyforge-bot" class="project-doc-anchor" aria-hidden="true"></span>Anleitung zum StoryForge-Bot {#故事熔炉-bot-使用说明}

::: warning Eingestellt: Die folgenden Informationen dienen nur als historische Referenz
Der Bot der QQ-Gruppe wurde am 28. November 2026 auf Beschluss des Wartungsteams entfernt. Er beantwortet keine Fragen mehr, generiert keine Bilder mehr und verschickt keine Benachrichtigungen zu Updates mehr. Folgen Sie nicht mehr den nachstehenden Anweisungen, um den Bot zu suchen oder in der Warteschlange zu warten. Nutzen Sie bei Problemen mit dem Projekt den [offiziellen Feedbackkanal](/de/feedback/). Informationen zu Updates finden Sie im [Änderungsprotokoll](/de/updates/changelog). Die Anleitung vom 12. Oktober bleibt unten erhalten, damit sich ältere Einträge leichter zuordnen lassen.
:::


Im Folgenden wird eine inzwischen eingestellte Funktion beschrieben. Der StoryForge-Bot war der Assistent des StoryForge-Projekts in QQ-Gruppen und bot **Antworten auf Projektfragen, Benachrichtigungen über Updates und Bilderzeugung aus Text**. Dieser Artikel gilt für Gruppen, denen der Bot hinzugefügt und in denen er von den Projektverantwortlichen eingerichtet worden war. Der Inhalt wurde anhand der am **12. Oktober 2026** verfügbaren Funktionen überprüft.

Dieser Gruppenassistent läuft eigenständig. Gruppenmitglieder müssen keinen API-Schlüssel für ein Modell eingeben. Der Assistent kann die Werke, die du in der StoryForge-App gespeichert hast, weder lesen noch bearbeiten. Die Modelleinstellungen der App findest du unter [Modell- und API-Konfiguration](/de/getting-started/model-config).

## <span id="_1-mention-the-bot" class="project-doc-anchor" aria-hidden="true"></span><span id="_1-so-rufst-du-den-bot-auf" class="project-doc-anchor" aria-hidden="true"></span>1. So rufst du den Bot auf {#_1-怎么叫机器人}

Gib `@` in das Nachrichtenfeld von QQ ein und wähle **„故事熔炉bot“** aus der Mitgliederliste aus. Du kannst den Bot auch mit Stichwörtern wie „故事“ oder „熔炉“ suchen und ihn dann auswählen. Gib anschließend eine Frage oder einen Befehl ein.

**Du musst den Bot tatsächlich auswählen.** Wenn du nur den Text `@故事熔炉bot` aus den folgenden Beispielen kopierst, reagiert der Bot möglicherweise nicht. In normalen Chats meldet er sich nicht von selbst. Erwähne ihn zuerst mit @, bevor du eine Frage stellst oder einen Befehl verwendest.

## <span id="_2-project-q-a" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-fragen-und-antworten-zum-projekt" class="project-doc-anchor" aria-hidden="true"></span>2. Fragen und Antworten zum Projekt {#_2-项目答疑}

Erwähnen Sie den Bot direkt mit @ und stellen Sie Ihre Frage. Weitere Befehle sind nicht nötig. Zum Beispiel:

```text
@故事熔炉bot Was ist StoryForge? Wie gelingt der Einstieg?
@故事熔炉bot Wie konfiguriere ich ein Modell?
@故事熔炉bot Wie sichere und exportiere ich meine Werke?
@故事熔炉bot Welche Funktionen wurden kürzlich aktualisiert?
```

Wir beantworten Fragen zum Projekt, zu Funktionen und Einschränkungen, zum Einstieg, zur Installation, zur Modellkonfiguration, zu Sicherung und Export, zu häufigen Problemen und zum Entwicklungsstand. Gib bei einem Problem bitte **die betroffene Funktion, die ausgeführten Schritte und den Wortlaut der Fehlermeldung** an.

Bei allgemeinen Fragen werden derzeit nur die ersten **1.000 Zeichen** jeder Frage verarbeitet. Fasse bei langen Fehlerprotokollen zuerst das Problem zusammen und reiche dann die nötigen Informationen in mehreren Nachrichten nach. Beschreibungen für die Bildgenerierung unterliegen dieser Begrenzung nicht.

Der Bot kann **relevante Nachrichten aus dem Gruppenchat der letzten 10 Minuten** heranziehen, um den Kontext zu verstehen. Er merkt sich aber nicht die gesamte Diskussion und hat kein Langzeitgedächtnis für Chats. Seine Antworten stützen sich auf die öffentliche Wissensdatenbank und die Unterlagen auf GitHub. Aussagen von Gruppenmitgliedern sind kein Ersatz für überprüfte Projektfakten.

Die Synchronisierung von Informationen kann sich verzögern, und Antworten können fehlerhaft sein. Eine Aktualisierung des Hauptzweigs, die Veröffentlichung einer neuen Version und die Bereitstellung auf der offiziellen Website sind unterschiedliche Zustände. Eine Antwort ist keine Zusage, dass eine Funktion bereits verfügbar ist.

## <span id="_3-public-commands" class="project-doc-anchor" aria-hidden="true"></span><span id="_3-offentliche-anweisungen" class="project-doc-anchor" aria-hidden="true"></span>3. Öffentliche Anweisungen {#_3-公开指令}

Beginne jeden Befehl mit einer @Erwähnung des Bots.

| Befehl | Zweck |
| --- | --- |
| `/帮助` | Anleitungen und Befehle für reguläre Mitglieder anzeigen |
| `/状态` | Prüfen, ob Fragen und Antworten aktiviert sind, und den Status der Update-Abonnements und der Synchronisierung der Wissensdatenbank anzeigen |
| `/最新` | Die zuletzt synchronisierten Aktualisierungen des GitHub-Hauptbranches, der Release-Pakete und der offiziellen Website anzeigen |
| `/生图` Beschreibung | Aus einer vollständigen Textbeschreibung ein Bild generieren |

Zum Beispiel: `@故事熔炉bot /最新`.

## <span id="_4-text-to-image-generation" class="project-doc-anchor" aria-hidden="true"></span><span id="_4-bilder-aus-text-generieren" class="project-doc-anchor" aria-hidden="true"></span>4. Bilder aus Text generieren {#_4-文字生图}

### <span id="basic-use-and-resolution" class="project-doc-anchor" aria-hidden="true"></span><span id="grundlegende-verwendung-und-abmessungen" class="project-doc-anchor" aria-hidden="true"></span>Grundlegende Verwendung und Abmessungen {#基本用法与尺寸}

```text
@故事熔炉bot /生图 Eine rotgetigerte Katze sitzt am Fenster und blickt in den Sternenhimmel, Bilderbuchstil, ohne Text
@故事熔炉bot /生图 16:9 Eine schwebende Stadt über einem Wolkenmeer, Morgenlicht, filmische Optik
@故事熔炉bot /生图 4K 2:3 Eine erwachsene Person in einem dunkelblauen Trenchcoat, Ganzkörperaufnahme, beide Füße samt Schuhen vollständig im Bild, realistische Fotografie
```

- Erzeuge jeweils **ein Bild** und sende das Bild direkt, keinen Link.
- Ohne Angaben **wird das Seitenverhältnis automatisch anhand der Beschreibung gewählt; die Standardgröße ist 2K**. Du kannst `1K、2K、3K、4K` angeben. Größe und Seitenverhältnis können in beliebiger Reihenfolge stehen.
- Unterstützte Seitenverhältnisse: `1:1、16:9、9:16、3:4、4:3、2:3、3:2、21:9`. Das sind die vom Modell unterstützten Seitenverhältnisse und Größenstufen. Beliebige exakte Pixelmaße sind nicht garantiert.
- **Der Bot setzt für Prompts kein Zeichenlimit und kürzt Bildbeschreibungen nicht selbst**. Die Begrenzung pro QQ-Nachricht und die Grenzen des Modelldienstes gelten weiterhin. Wird die Beschreibung zu lang, formuliere zuerst die wesentlichen Anforderungen und vermeide Wiederholungen oder Widersprüche.
- `/生图，` Beschreibung und `/生图：` Beschreibung werden akzeptiert. Der Befehl `/生图` bleibt erforderlich; „Zeichne mir ein Bild“ allein startet keine Generierung.
- Derzeit wird nur **die Bilderzeugung aus Text** unterstützt. Du kannst kein Referenzbild zur Bearbeitung hochladen. Auch der Kontext des Gruppenchats und die darin geteilten Bilder werden nicht automatisch in die Bildbeschreibung übernommen. Gib bei jedem Befehl alle Anforderungen an.

### <span id="automatic-prompt-refinement" class="project-doc-anchor" aria-hidden="true"></span><span id="automatische-verfeinerung-von-prompts" class="project-doc-anchor" aria-hidden="true"></span>Automatische Verfeinerung von Prompts {#自动细化提示词}

Vor der Generierung ergänzt der Bot fehlende Vorgaben zu Bildaufbau, Proportionen, Stil, Hintergrund, Beleuchtung und Bildqualität und behält die ursprüngliche Beschreibung vollständig bei. **Die ausdrücklichen Vorgaben des Benutzers haben Vorrang**.

Erwähnt eine Figurenbeschreibung etwa hohe Absätze, Schuhe und Socken oder die Darstellung der Beine, ohne einen Bildausschnitt vorzugeben, wird bevorzugt eine Ganzkörperansicht ergänzt. Steht ausdrücklich „Halbfigur“ im Text, bleibt dieser Ausschnitt erhalten. Müssen die Schuhe zu sehen sein, schreibe „Ganzkörperansicht, beide Füße und Schuhe vollständig im Bild“ und nicht zugleich „Halbfigur“.

Falls der Verfeinerungsdienst ausfällt, wird die Generierung mit der Basisvorlage fortgesetzt und in der Ergebnisbeschreibung darauf hingewiesen. Sowohl die Verfeinerung als auch die Bilderzeugung laufen über den Agnes-Modelldienst. Es ist nicht garantiert, dass jedes Bild alle Details korrekt wiedergibt.

### <span id="queue-and-result-attribution" class="project-doc-anchor" aria-hidden="true"></span><span id="warteschlange-und-zuordnung-der-ergebnisse" class="project-doc-anchor" aria-hidden="true"></span>Warteschlange und Zuordnung der Ergebnisse {#排队与结果归属}

Die Aufgabe wurde erst angenommen, wenn „**Zur Warteschlange für die Bildgenerierung hinzugefügt**“ zusammen mit einer Aufgabennummer angezeigt wird. Der Hinweis zeigt, wie viele Aufgaben vorher an der Reihe sind.

- Dieselbe Person kann nacheinander **unterschiedliche Beschreibungen** einreichen, etwa je eine für eine orangefarbene, eine gelbe und eine schwarze Katze, ohne auf das vorherige Bild warten zu müssen.
- Gruppenübergreifend wird jeweils nur ein Bild generiert. Die Anfragen werden in der Reihenfolge ihres Eingangs bearbeitet. **Für offene Aufgaben gelten folgende Höchstgrenzen: 5 pro Person in derselben Gruppe, 10 in dieser Gruppe und 20 insgesamt**.
- Dieselbe Beschreibung eines Mitglieds wird nicht erneut angenommen, solange sie in der Warteschlange steht oder das Bild generiert wird. Auch in den ersten 60 Sekunden nach der Annahme werden Duplikate abgefangen. Für unterschiedliche Beschreibungen gilt diese Frist nicht, und verschiedene Mitglieder können dieselbe Beschreibung jeweils einreichen.
- Bei einem Duplikat oder einer vollen Warteschlange erklärt der Bot den Grund und meldet: „**Diese Anfrage wurde nicht in die Warteschlange aufgenommen**.“ Solche Anfragen werden später nicht automatisch eingereiht. Reiche sie erneut ein, sobald die Bedingungen erfüllt sind. Pro Person erscheint höchstens alle 30 Sekunden eine Meldung mit dem Grund. Wer dieselbe Anfrage wiederholt sendet, erhält nicht jedes Mal eine Meldung.
- Nach Abschluss werden **das Bild, die Aufgabennummer, die Kurzfassung der Beschreibung und der Spitzname der einreichenden Person (sofern von QQ bereitgestellt) zu einem einzigen Ergebnis mit Bild und Text zusammengefasst**. Zur Zuordnung dient derzeit ein einfacher Spitzname. Eine zuverlässige native @-Benachrichtigung in QQ oder ein zuverlässiges Zitat der ursprünglichen Nachricht gibt es nicht. Gleiche das Bild mit der Aufgabennummer und der Beschreibung ab.

Die Wartezeit in der Warteschlange kommt hinzu. Verfeinerung und Generierung können mehrere Dutzend Sekunden oder länger dauern; das Ergebnis liegt nicht sofort vor. Reiche dieselbe Aufgabe nicht erneut ein, nur weil das Bild noch nicht fertig ist. Bei langer Wartezeit kann außerdem die Frist verstreichen, in der QQ eine Antwort auf den ursprünglichen Befehl zulässt. Ob das Ergebnis zugestellt werden kann, hängt letztlich von den Berechtigungen und Einschränkungen der Plattform ab.

### <span id="upload-and-delivery-failures" class="project-doc-anchor" aria-hidden="true"></span><span id="was-tun-wenn-das-hochladen-oder-senden-fehlschlagt" class="project-doc-anchor" aria-hidden="true"></span>Was tun, wenn das Hochladen oder Senden fehlschlägt? {#上传与发送失败怎么办}

| Meldung oder Situation | Bedeutung und Vorgehen |
| --- | --- |
| Upload wird einmal wiederholt | Das Bild wurde generiert, beim Hochladen zu QQ trat jedoch ein vorübergehender Netzwerkfehler auf. Der Bot lädt dasselbe Bild noch einmal hoch. Bitte warte. |
| Bild generiert, Upload zu QQ fehlgeschlagen | Der Upload ist weiterhin nicht gelungen. Das Bild wurde nicht an die Gruppe gesendet, der Auftrag ist beendet. Du kannst ihn später erneut einreichen. |
| QQ verweigert den Versand mit Fehlercode | Generierung und Upload sind abgeschlossen, aber die Plattform hat den abschließenden Versand an die Gruppe abgelehnt. Der Auftrag ist beendet. Passe die Beschreibung an und reiche ihn erneut ein oder teile dem Wartungsteam Auftragsnummer und Fehlercode mit. |
| Ergebnis der Bildgenerierung ungewiss | Ein Schritt wie der Aufruf der Bildgenerierungs-API hat kein überprüfbares Ergebnis geliefert. Das Bild wird nicht automatisch neu generiert. Prüfe später die Gruppennachrichten, bevor du über eine erneute Einreichung entscheidest. |
| Keine Antwort | Prüfe, ob du den Bot tatsächlich mit @ erwähnt und `/生图` verwendet hast. Achte auf Warteschlangen- und Ablehnungshinweise, warte kurz und frage dann mit `/状态` den Status ab. Sende dieselbe Anfrage nicht mehrfach hintereinander. |

Bei einem vorübergehenden Uploadfehler ist höchstens ein weiterer Versuch möglich. Pro Uploadversuch wird maximal 60 Sekunden gewartet. Beim erneuten Upload wird nur das bereits erzeugte Bild verwendet und **kein neues Bild generiert**. Bei Berechtigungsproblemen, Kontingentgrenzen oder ausdrücklicher Ablehnung wird der Upload nicht automatisch wiederholt. Wenn unklar ist, ob das Bild an die Gruppe gesendet wurde, wird es nicht ohne Bestätigung erneut gesendet. Sobald der Fehler feststeht, wird die Duplikatsperre für diese Beschreibung aufgehoben und die restliche Warteschlange weiter abgearbeitet. Wenn die Wartungsverantwortlichen den Dienst pausieren oder der Dienst während der Generierung neu startet, können einige Aufträge abbrechen und werden nicht automatisch erneut ausgeführt.

## <span id="_5-updates-and-knowledge-synchronization" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-update-benachrichtigungen-und-synchronisierung-von-materialien" class="project-doc-anchor" aria-hidden="true"></span>5. Update-Benachrichtigungen und Synchronisierung von Materialien {#_5-更新通知与资料同步}

Sobald die zuständige Person das Update-Abonnement für diese Gruppe aktiviert hat:

- Das Änderungsprotokoll der Wissensdatenbank wird täglich um **20:00 Uhr Pekinger Zeit** geprüft. Benachrichtigungen werden nur bei neuen Einträgen gesendet.
- Aktualisierungen des Hauptzweigs auf GitHub und der Veröffentlichungspakete werden separat geprüft, üblicherweise etwa alle **5 Minuten**.
- Aktualisierungen aus der Zeit vor dem Abonnement werden nicht nachträglich versendet. Wird nur der Text eines älteren Eintrags geändert, löst das keine Benachrichtigung über einen neuen Eintrag aus.
- In QQ muss der Bot von sich aus Nachrichten senden dürfen. Ob Benachrichtigungen ankommen, hängt auch von den Berechtigungen und Sendelimits der Plattform ab. Wenn keine Benachrichtigung ankommt, erwähnen Sie den Bot mit @ und fragen Sie mit `/最新` selbst nach.

Die Hilfematerialien werden etwa alle **30 Minuten** vollständig synchronisiert. Die Seite mit dem Änderungsprotokoll wird normalerweise etwa alle **5 Minuten** aktualisiert. Bei einem Netzwerkausfall bleiben die bisherigen Materialien verfügbar. Bei deutlicher Verzögerung erscheint ein Hinweis, dass die Materialien möglicherweise nicht mehr aktuell sind. Neu in die Wissensdatenbank hochgeladene Anleitungen erscheinen möglicherweise nicht sofort im Hilfeindex.

## <span id="_6-flood-protection-and-privacy" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-schutz-vor-nachrichtenflut-und-privatsphare" class="project-doc-anchor" aria-hidden="true"></span>6. Schutz vor Nachrichtenflut und Privatsphäre {#_6-防刷屏与隐私}

- Es gibt keine tägliche Obergrenze für Fragen. Bei gewöhnlichen Anfragen gilt **ein Mindestabstand von 10 Sekunden pro Gruppe und 15 Sekunden pro Mitglied**. Zusätzlich schützen eine Warteschlange und eine Begrenzung der Senderate vor Überlastung. Zu schnell aufeinanderfolgende Anfragen können ignoriert werden.
- Für die Bildgenerierung gelten die oben beschriebenen separaten Regeln zur Warteschlange und zum Schutz vor Duplikaten. Ein erneuter Upload löst keinen weiteren Aufruf des Bildgenerierungsmodells aus.
- Der Bot sendet in Gruppen keine Links in seinen Textnachrichten. Bei Quellen werden nur die Dokumentnamen angezeigt. Die Weblinks auf dieser Seite sind für die Nutzung beim Lesen in der Wissensdatenbank bestimmt.
- Normale Gruppennachrichten der letzten 10 Minuten werden vorübergehend im Serverspeicher gehalten. Sie werden nach Ablauf gelöscht und beim Neustart entfernt. Ein langfristiger Gruppenchatverlauf wird nicht gespeichert. Noch nicht bearbeitete Fragen mit @Erwähnung des Bots und Bildbeschreibungen gelangen kurzzeitig in die private Aufgabenwarteschlange des Servers. Sobald die Aufgabe abgeschlossen oder anderweitig beendet ist, wird der Originaltext gelöscht. Betriebsdaten wie Aufgaben-IDs, Statusangaben, Versandprotokolle und bei manchen Aufgaben die Anzeigenamen der Einreichenden bleiben erhalten.
- Bei der Beantwortung von Fragen werden **die aktuelle Frage, relevante Ausschnitte aus dem Gruppenchat und öffentlich zugängliche Quellen an Agnes gesendet**. Bei der Bildgenerierung erhält Agnes die Textbeschreibung zur Verfeinerung und Generierung. Die erzeugten Bilder werden im Arbeitsspeicher verarbeitet und auf QQ hochgeladen, damit sie in der Gruppe gepostet werden können. Sie werden weder auf der offiziellen Website noch in der Wissensdatenbank des Projekts gespeichert. Wenn Sie ein Bild langfristig behalten möchten, speichern Sie das in QQ empfangene Bild selbst.

**Senden Sie keine API-Schlüssel, Passwörter, privaten Manuskripte oder anderen sensiblen Informationen.** Der Bot kann für niemanden Server bedienen, Projekte ändern oder Verwaltungsaufgaben ausführen. Er kann auch nicht direkt auf persönliche Werke oder lokale Dateien zugreifen. Dass der Gruppenassistent Bilder erzeugen kann, bedeutet nicht, dass der StoryForge-Webanwendung automatisch derselbe Dienst zur Verfügung steht.
