# Naad can beat the leaders where they're weakest

Naad's biggest gaps against the market leaders are not in the core visit. They are in the **channels and the government plumbing around the visit**. The gaps are WhatsApp and SMS messages to patients, speech recognition in Indian languages and Hinglish, ABDM/ABHA linking (India's national health-record network), cashless insurance desks, and the deeper nursing, pharmacy-purchasing and lab tools that Indian hospital systems such as MocDoc, KareXpert and Practo Insta list as standard. Ambient listening on its own no longer makes Naad unique in India. Eka Care's EkaScribe works in "15+ Indian languages" and was picked by the National Health Authority (NHA) for public facilities ([eka.care](https://www.eka.care/); [Analytics India Magazine](https://analyticsindiamag.com/ai-news/nha-selects-ekacare-for-ai-voice-scribe-in-public-health-facilities)). HealthPlix's H.A.L.O turns conversations into prescriptions for a user base of more than 14,000 doctors ([Sarvam](https://www.sarvam.ai/stories/HealthPlix)). Naad does lead in places, though. No product in the research joins live ambient capture at reception, the doctor's room and the physio session to a working front desk, ward, pharmacy and patient app in one system. Naad's safety rules (the AI never writes the diagnosis or examination, and a human must sign off) are stricter than the US leaders'. Its hash-chained audit log, which makes any later tampering detectable, goes further than the "audit trails" competitors advertise. The best openings are the failure modes the leaders have not fixed. Omissions are the most common AI-note error ([JMIR Med Inform 2026](https://medinform.jmir.org/2026/1/e86474)). Login friction stops patients doing home exercises ([PLOS Digital Health 2024](https://uhra.herts.ac.uk/id/eprint/11467/1/journal.pdig.0000626.pdf)). No vendor markets readiness for India's data-protection law, the DPDP Act ([KPMG](https://kpmg.com/in/en/insights/2025/12/the-privacy-prescription-impact-of-dpdp-act-and-rules-in-healthcare-and-life-sciences-sector.html)). Users complain about add-on fees ([TechTarget/KLAS](https://www.techtarget.com/searchhealthit/news/366626047/How-6-ambulatory-EHR-providers-stack-up)). Many of the winning moves cost nothing to run. The channel and government items (WhatsApp, SMS, payment gateway, the ABDM security audit, NHCX, NABH) need the owner's approval because they cost money or need registration.

### Words used in this report

| Term | Plain meaning |
|---|---|
| EMR / HMS | Electronic medical record (the clinical chart) / hospital management system (the whole hospital: billing, beds, pharmacy) |
| Ambient scribe | Software that listens to the visit and drafts the note |
| ABDM / ABHA | Ayushman Bharat Digital Mission, India's national health-data network / the patient's 14-digit health ID in it |
| M1, M2, M3 | ABDM integration stages. M1 is creating and verifying ABHA IDs plus "Scan and Share" QR registration. M2 sends records out when the patient consents. M3 fetches records from other hospitals |
| HFR / HPR | Government registries of health facilities and of health professionals |
| DHIS | Digital Health Incentive Scheme, government cash for hospitals and software firms that create ABDM-linked records |
| NHCX / TPA / PM-JAY | National Health Claims Exchange (digital insurance claims) / third-party administrator handling insurance for insurers / the government's Ayushman Bharat insurance scheme |
| NABH | National accreditation body for hospitals, which also certifies hospital software |
| NMC | National Medical Commission, which sets the prescription-writing rules |
| DPDP Act | Digital Personal Data Protection Act, India's privacy law |
| CDSS | Clinical decision support, such as drug-interaction warnings |
| MAR | Medication administration record: the nurse's chart of each dose given, held or refused |
| I/O | Intake-output chart (fluids in and out over 24 hours) |
| PROM / MCID | Patient-reported outcome measure (a scored questionnaire such as the Oswestry back-pain score, ODI) / the smallest change that matters clinically |
| HEP | Home exercise programme |
| HL7 / FHIR / DICOM | Standard formats for sending lab results, health records and scan images between systems |
| PO / GRN | Purchase order / goods received note (pharmacy buying) |
| KLAS | US research firm that rates health software from user surveys |
| RCT | Randomised controlled trial |

## Executive summary: Naad wins on joined-up flow and loses on channels

The research covered five groups: Indian clinic software (Practo Ray, Eka Care, HealthPlix, DocOn, MocDoc), Indian hospital systems (MocDoc, KareXpert, Practo Insta and smaller players), global EHRs (Epic with MyChart, athenahealth, eClinicalWorks with healow), ambient AI scribes (Abridge, Microsoft Dragon Copilot, Sunoh, Suki, Nabla, Heidi, EkaScribe and Indian newcomers) and physiotherapy software (Jane, Cliniko, WebPT, Physitrack, MedBridge and Indian tools). Across all five groups the leaders compete on four things that Naad either lacks or only partly has.

**First, messaging channels.** WhatsApp is the main way Indian clinics reach patients. Eka sells WhatsApp messages at **₹1 a message** and a clinic-branded WhatsApp and SMS number for **₹24,999 a year** ([Eka plan pricing](https://eka.care/practice-management/plan-pricing)). MocDoc sends appointment and report alerts by WhatsApp and SMS ([MocDoc](https://mocdoc.com/)). Practo Ray bundles 8,000 free SMS ([SaaSworthy](https://www.saasworthy.com/product/ray-by-practo)) and carries a clinic testimonial claiming reminders "dropped no-shows by over 70%" ([Practo Ray](https://www.practo.com/ray)). Naad has only copy-paste reminders.

**Second, Indian languages.** EkaScribe, Patient Square (20+ languages, Hinglish in and English note out), ScribeMed and HealthPlix all claim Hindi-English code-mixing ([Patient Square](https://patientsquare.com/in/blog/india-ai-scribe-comparison/); [ScribeMed](https://www.scribemed.in/)). Naad's capture is English-only today.

**Third, government and insurance plumbing.** MocDoc claims ABDM M1 to M3, NHCX claims and NABH Advanced software certification ([MocDoc PMJAY software](https://mocdoc.com/pmjay-integrated-hospital-software)). Eka markets itself as "NHA approved" and openly sells DHIS incentives as a revenue feature ([eka.care](https://www.eka.care/)). Naad has a manual claims tracker and no ABDM.

**Fourth, the depth of hospital modules.** The gaps are nursing charts (MAR, intake-output), operating-theatre scheduling, pharmacy purchasing, lab barcodes and analyser links ([MocDoc Hyderabad page](https://mocdoc.com/india/ts/hospital-software-hyderabad); [KareXpert HIMS](https://www.karexpert.com/hospital-information-management-system/)).

Naad already matches or beats the field in several places, based on what the sources document. Its front desk has a waitlist that offers freed slots automatically, which is the same idea as Epic MyChart's praised "Fast Pass" ([South Shore Health](https://www.southshorehealth.org/wellness/blog/waitlists-skip-line-and-more-four-exciting-south-shore-mychart-enhancements)). It also has no-show risk scoring (healow markets the same idea, [eCW](https://www.eclinicalworks.com/products-services/meet-your-ai-powered-ehr/)), a waiting-room token TV, live queue position in the patient app, session packages, and day-end cash closing. Indian hospital-system pages describe ambient AI nowhere. MocDoc's EMR is "template- and order-centric", and KareXpert markets "AI Healthcare" without naming a documentation feature ([KareXpert HIMS](https://www.karexpert.com/hospital-information-management-system/)). Naad's ambient capture inside a full hospital system is therefore a real lead over the Indian hospital-system vendors. It is not a lead over the Indian clinic scribes.

Naad's guardrails are a second lead. Eka's NHA scribe drafts the diagnosis, with the doctor approving it afterwards ([DEV Community](https://dev.to/shamuddin/ai-voice-scribe-for-clinics-ekacare-wins-nha-cost-rs-1499-2g7n)), while Naad never lets the AI write it. Naad's existing "quality gate" already flags missing items before sign-off. That is the seed of the omission check the evidence says the market needs.

For physiotherapy, Naad has the structure (caseload, plans with goals, session records with pain, range of motion and strength, exercise library, progress chart, packages) but not the content the leaders sell on. Physitrack has **18,000+ exercise videos** in 15+ languages including Hindi ([Physitrack](https://physitrack.com/)). WebPT has **200+ auto-scored outcome measures** ([WebPT outcomes](https://get.webpt.com/outcomes/)). Jane has **1,000+ charting templates** and drawable body charts ([Jane physio](https://jane.app/physio)). In India, Physiqcian sends plans on WhatsApp for **₹300 a month** ([Physitrack: exercise prescription India](https://www.physitrack.com/insights/best-exercise-prescription-software-india)).

## Gap matrix: 15 areas, where Naad stands today

"Yes" means Naad has it as of v0.13.1. "Partial" means part of it exists. "No" means it is absent. Product names in the second column are the ones the sources confirm. Most of the evidence is the vendor's own description.

### Patient history and longitudinal record

| Feature | Who has it | Naad | Notes |
|---|---|---|---|
| Visit timeline and history | All leaders; eCW PRISMA has a searchable timeline ([eCW PRISMA](https://www.eclinicalworks.com/products-services/interoperability/prisma/)) | Partial | Naad has visit timelines for reception and the patient. It has no search across the record |
| Trend graphs for vitals and labs across visits | Epic Synopsis and Chart Review ([UIowa Epic](https://epicsupport.sites.uiowa.edu/node/716)) | Partial | Physio progress chart and vitals exist. Lab results are free text, so they can't be trended |
| Problem list, coded allergies with reaction and severity | Inferred minimum bar from Epic; not confirmed for Indian vendors | Partial | Allergies and conditions are editable. Status and onset dates are not confirmed |
| Digitising old paper reports and prescriptions with AI | HealthPlix ([Capterra](https://www.capterra.com/p/10005728/HealthPlix/)); eCW PRISMA AI for outside records ([FinancialContent](https://www.financialcontent.com/article/bizwire-2026-7-9-eclinicalworks-prisma-ai-and-prismanet-consolidate-fragmented-records-accelerating-care-at-joi-life-wellness)) | No | A storage bucket exists, but lab file upload isn't built and there is no AI extraction |
| Fetch or share records through ABHA | Eka, Practo Ray, MocDoc ([eka.care](https://www.eka.care/); [Practo Ray](https://www.practo.com/ray)) | No | Needs ABDM M2 and M3 |
| Paediatric growth charts, vaccination reminders | DocOn ([App Store](https://apps.apple.com/in/app/id1459988865)) | No | Only relevant if Naad targets paediatrics |

### History analysis, AI and decision support

| Feature | Who has it | Naad | Notes |
|---|---|---|---|
| AI pre-visit summary | Epic Insights (16M+ uses a month), Abridge pre-visit card ([Epic](https://www.epic.com/epic/post/epic-ai-charting-rolls-out-alongside-an-expanding-set-of-built-in-ai-capabilities/); [Abridge](https://www.abridge.com/product)) | Partial | Naad's "Before you start" snapshot is rule-based, with no AI summary or citations |
| Ask the patient's chart | Suki, athena Sage (shows sources), eCW healowIQ, Heidi, Eka DocAssist ([athenahealth](https://www.athenahealth.com/resources/blog/introducing-chart-assist-clinical-ai-assistant); [Eka Doc](https://apps.apple.com/us/app/id1598859349)) | No | Eka already offers this in India |
| Drug-interaction and allergy alerts | Eka CDSS, MocDoc, Ruby AI ([eka.care](https://www.eka.care/); [MocDoc blog](https://mocdoc.com/blog/top-nabh-accredited-hospital-management-software)) | Partial | Naad has a small rule set. Its drug database source is not stated |
| Suggested investigations and diagnoses | Eka CDSS; athena ambient suggests diagnoses and orders ([athenahealth EHR](https://www.athenahealth.com/solutions/electronic-health-records)) | No (by design for diagnosis) | Investigation suggestions are still possible inside Naad's rules |
| Answers citing medical literature | Abridge (NEJM, JAMA, Cochrane), eCW healowIQ ([Abridge](https://www.abridge.com/product)) | No | Optional |
| Care-gap registries (overdue diabetes review and similar) | eCW, Abridge ([eCW](https://www.eclinicalworks.com/products-services/meet-your-ai-powered-ehr/)) | Partial | Naad has due-follow-up and lapsed-patient lists |
| Risk scores | Epic (sepsis model performed poorly when tested independently), healow no-show model | Partial | Naad has history-based no-show risk |

### Ambient scribe

| Feature | Who has it | Naad | Notes |
|---|---|---|---|
| Ambient capture to structured note with sign-off | All scribes | Yes | Also covers reception and physio, which is unusual |
| Indian languages and Hinglish | EkaScribe (15+), Patient Square (20+), HealthPlix, ScribeMed, Ruby | No | English only. This is the largest clinical gap |
| Linked evidence (each note line traced to transcript and audio) | Abridge ([Abridge](https://www.abridge.com/product); [Sacra](https://sacra.com/c/abridge/)) | No | No Indian vendor documents it |
| Orders queued from the conversation | Dragon Copilot ("over a dozen order types"), Epic AI Charting, Abridge ([Microsoft](https://www.microsoft.com/en-us/microsoft-cloud/blog/healthcare/2025/03/03/meet-microsoft-dragon-copilot-your-new-ai-assistant-for-clinical-workflow/)) | Partial | Naad has one-tap test orders. AI-queued orders are not confirmed |
| Prescription drafted from the visit | EkaScribe, HealthPlix H.A.L.O, Patient Square ([Digital Health News](https://www.digitalhealthnews.com/healthplix-launches-ai-powered-h-a-l-o-for-doctor-patient-interactions)) | Partial / verify | Naad has a formulary Rx pad and repeat-Rx. Whether the AI drafts the Rx is not stated |
| Patient-friendly after-visit summary | Dragon Copilot, Heidi ([Heidi](https://www.heidihealth.com/ai-instructions)) | Partial | Naad gives advice in English, Hindi and Marathi |
| Referral letter drafted from the visit | Dragon Copilot, Heidi | Partial | Naad has referrals to colleagues, but no AI letter |
| Diagnosis code suggestions | Suki, Epic Penny, Heidi ([Suki](https://www.suki.ai/press-releases/smarter-codes-speedier-reimbursements-suki-supercharges-revenue-cycle-with-next-gen-ai/)) | Partial | Naad has curated ICD-10 search with about 85 codes |
| Voice edits ("make the history a bulleted list") | Epic AI Charting ([Epic](https://www.epic.com/epic/post/epic-ai-charting-rolls-out-alongside-an-expanding-set-of-built-in-ai-capabilities/)) | No | Answers the main complaint that notes are too long |
| Inpatient and discharge drafting | Epic Art (discharge summaries 20–30% faster), Abridge Inpatient ([Healthcare IT News](https://www.healthcareitnews.com/news/epic-unveils-ai-agents-showcases-new-foundational-models); [BusinessWire](https://www.businesswire.com/news/home/20250618519815/en/Abridge-Announces-Inside-for-Inpatient-and-Initial-Rollout-of-Outpatient-Orders)) | No | |
| Offline or low-bandwidth recording | Eka has announced an on-device model; it is not confirmed as shipped ([BiotechReality](https://www.biotechreality.com/2026/02/eka-care-offline-medical-scribe-nvidia-india-ai.html)) | No / verify | |
| Audio not stored after the note | Nabla ([Nabla](https://nabla.com/blog/privacy-security)) | Unknown | Make it a setting |
| Per-visit recording consent | Expected; no vendor's consent screen was documented | Partial | A consent field exists |
| AI quality metrics (edit counts) | Epic ([MedTech Dive](https://medtechdive.com/news/epic-rolls-out-ai-charting-art-notetaking-documentation-scribe/811578)) | No | |
| Works inside other EMRs (browser extension) | EkaScribe Chrome extension ([Chrome Web Store](https://chromewebstore.google.com/detail/nncfcjgelepkhpjfkejgkncdfbcfmhom)) | No | Naad is an installable web app (PWA) |

### Consultation and e-prescription, including NMC rules and ABDM

| Feature | Who has it | Naad | Notes |
|---|---|---|---|
| Specialty prescription pads and templates | Eka Doc Pro, HealthPlix (16 specialties) ([Capterra](https://www.capterra.co.uk/software/1044180/healthplix)) | Partial | Naad has an ortho-focused Whisperer and a formulary |
| NMC-style print: generic names legibly (capitals preferred), registration number, qualifications, signature, date | HealthPlix claims "MCI guidelines" ([Techjockey](https://www.techjockey.com/detail/healthplix)); NMC Dec 2025 notice ([Business Standard](https://www.business-standard.com/health/nmc-asks-medical-colleges-to-form-panels-to-track-prescription-practices-125121601291_1.html); [Telangana Today](https://telanganatoday.com/nmc-directs-medical-colleges-to-monitor-doctors-prescriptions)) | Partial / verify | Check that the print format meets every item |
| Prescription in regional languages | MocDoc (Telugu/English), HealthPlix ([MocDoc](https://mocdoc.com/india/ts/hospital-software-hyderabad)) | Partial | Advice only, in Hindi and Marathi |
| Prescription sent digitally or on WhatsApp | Eka, DocOn | Partial | Patient app only |
| ABDM M1: ABHA creation, Scan and Share at registration | Eka, MocDoc, Practo Ray | No | The ministry says Scan and Share cuts queue time from 30–40 minutes to 5–10 ([MoHFW](https://www.mohfw.gov.in/press-info/7908)) |
| ABDM M2/M3, HPR doctor sign-in | MocDoc (claims M1–M3), Eka NHA scribe (HPR) | No | |
| Lab home collection, medicine delivery | Eka Doc Pro (Metropolis, eVital) | No | Partnerships, not code |
| Leave and fitness certificates | Common | Yes | |

### Specialty templates

| Feature | Who has it | Naad | Notes |
|---|---|---|---|
| Specialty-specific note styles | Abridge, Nabla (55+ specialties, third-party claim) ([BastionGPT](https://bastiongpt.com/which-is-the-best-ai-scribe)) | Partial | Ortho and physio only |
| Template library, including a community library | Jane (1,000+), Heidi community templates ([Heidi](https://heidihealth.com/templates)) | No | |
| Custom form builder | Eka (₹9,999 a year add-on), Insta configurable registration | No | |

### Front desk and scheduling

| Feature | Who has it | Naad | Notes |
|---|---|---|---|
| Calendar, walk-ins, tokens, queue | All | Yes | Naad's set is broad |
| Waitlist that auto-offers freed slots | MyChart Fast Pass, Jane | Yes | Indian vendors don't document it |
| Automatic SMS reminders | Practo Ray, MocDoc | No | Copy-paste only |
| WhatsApp booking and reminders | Eka (add-on), MocDoc, PhysioCare | No | |
| Booking through Google (Reserve with Google) and Google profile analytics | Eka ([Eka Doc](https://apps.apple.com/us/app/id1598859349)) | No | |
| Marketplace discovery | Practo.com via Practo Ray | No | Not realistic to copy |
| Online check-in with questionnaires and consents | MyChart (up to 7 days ahead), healow ([UVM Health](https://www.uvmhealth.org/Pages/MyChart/Features.aspx)) | No | |
| Barcode or photo registration card, configurable form | Insta ([Practo Insta features](https://www.practo.com/providers/clinics/insta/features)) | No | |
| AI voice or chat receptionist | healow Genie, EkaAgents, Patient Square Copilot (₹7,999 a month) | No | |
| No-show risk | healow (claims 90% accuracy) | Yes | |

### Billing, insurance and TPA

| Feature | Who has it | Naad | Notes |
|---|---|---|---|
| Receipts, discounts, part payments, voids, day-end closing | Common | Yes | |
| Packages (surgery, multi-visit, physio sessions) | Insta, Jane, PhysioDesk | Yes | |
| Rate variants by ward class or payer, charge heads | Insta | Partial | Single price list |
| Corporate and credit billing, co-pay split | Insta, MocDoc ([Crozdesk](https://crozdesk.com/industry-specific/healthcare-software/mocdoc)) | No | |
| Payer and plan lists, pre-authorisation amounts | Insta, KareXpert accounts receivable from TPAs | Partial | Manual tracker. Insurers must answer a complete cashless request within 1 hour ([Ditto](https://joinditto.in/articles/health-insurance/hospital-tpa-desk/)) |
| PM-JAY and NHCX digital pre-authorisation and claim status | MocDoc ([MocDoc](https://mocdoc.com/pmjay-integrated-hospital-software)) | No | Needs registration |
| Doctor payout and revenue share | KareXpert | No | |
| GST invoices | PhysioDesk claims it ([Physitrack India PMS](https://www.physitrack.com/insights/best-pms-for-physio-india)) | No | |
| Online payment (pre-pay, pay links, Apple/Google Pay) | Practo Ray, healow, Jane Payments | Partial | UPI QR with manual confirmation |
| Accounting integration (Tally, SAP) | MocDoc, Insta (Focus ERP) | No | CSV export only |

### Pharmacy

| Feature | Who has it | Naad | Notes |
|---|---|---|---|
| Batch and expiry, earliest-expiry-first picking, dispensing billed | MocDoc, Insta | Yes | |
| Purchase orders, goods received, supplier comparison | MocDoc ([MocDoc vs KareXpert](https://mocdoc.com/blog/mocdoc-vs-karexpert-hospital-management-software-comparison)) | No | |
| Reorder and near-expiry alerts, expiry-loss and non-moving reports | MocDoc | No | |
| Ward indents and returns, implants and consumables | Insta | No | |
| Barcode dispensing and stock audit, multi-store | MocDoc | No | |
| Schedule H/H1 register | Not confirmed for any vendor | No | It is a legal register, so worth adding |

### Lab and imaging

| Feature | Who has it | Naad | Notes |
|---|---|---|---|
| Orders, results, doctor review and flag | All | Partial | Results are summary text |
| Barcode sample tracking | MocDoc | No | |
| Analyser interface (HL7) | MocDoc, Insta | No | |
| Multi-level result approval | MocDoc, Insta | Partial | Doctor review only |
| Branded report with reference ranges and graphs, delivered to patient | MocDoc | Partial | Delivered through the patient app; no formatted report |
| Imaging archive (PACS/RIS, DICOM) | KareXpert | No | Enterprise-level |
| Turnaround and technician reports | MocDoc | No | |

### Inpatient, ward and nursing

| Feature | Who has it | Naad | Notes |
|---|---|---|---|
| Admit, transfer and discharge; live bed board; deposits | MocDoc, KareXpert | Yes | |
| Vitals with abnormal flags | MocDoc nursing station | Yes | |
| Intake-output with 24-hour balance and graph | MocDoc, Sukraa ([SlideShare](https://www.slideshare.net/slideshow/sukraa-clinical-system/249523510)) | No | |
| MAR: scheduled doses given, held or refused | KareXpert (third-party listing), Epic Rover ([SoftwareFinder](https://softwarefinder.com/emr-software/karexpert)) | No | |
| Nurse role and mobile nursing app | Epic Rover | No | No nurse role exists |
| Doctor rounds log | MocDoc | Partial | Ward journey stages |
| Nurse-raised orders that bill automatically | MocDoc | No | |
| Operating-theatre scheduling, diet, sterile supplies (CSSD), housekeeping | KareXpert, Insta, Halemind | No | |
| Discharge summary drafted automatically | MocDoc ("auto-filled"), Epic Art (AI) | No | Naad does settlement only |
| Shift handover, ICU charts | No vendor documents them | No | An open field |

### Patient app and engagement

| Feature | Who has it | Naad | Notes |
|---|---|---|---|
| Booking, visits, medicines, bills, reports | MyChart, healow, MocDoc | Yes | Naad also shows live queue position |
| WhatsApp prescriptions, reminders, broadcasts, medicine reminders | Eka, MocDoc | No | |
| Family or proxy accounts with age rules | MyChart ([UW Health](https://www.uwhealth.org/es/mychart)) | No | |
| Conversational assistant for bills and booking | Epic Emmie, healow Genie | No | |
| Test results explained in plain language | Epic Art: 32% fewer follow-up messages about results ([Memorial Hermann](https://memorialhermann.org/about-us/newsroom/press-releases/epics-ai-tool-helps-patients-understand-test-results)) | No | |
| Teleconsultation | Eka (200 free minutes), DocOn, Physitrack | No | |
| Review prompts and feedback | Eka (Google reviews), KareXpert | No | |
| App in regional languages | Physitrack (Hindi) | No | English only |

### Physiotherapy

| Feature | Who has it | Naad | Notes |
|---|---|---|---|
| Caseload, plans, sessions, exercise library, progress chart | Jane, Cliniko, WebPT | Yes | |
| AI scribe for physio notes | Jane, Physitrack, WebPT adding | Yes | Naad's is live |
| Drawable body chart | Cliniko, Jane, PhysioDesk ([Cliniko help](https://help.cliniko.com/en/articles/2348486-using-body-charts-in-treatment-notes)) | No | |
| Ready regional assessment templates with structured range of motion (ROM), manual muscle testing (MMT) and special tests | No leader documents these as built-in fields | Partial | Naad has ROM and strength fields. Jane users complain about template setup ([Capterra Jane](https://capterra.com/p/178984/Jane-App/reviews/)) |
| Auto-scored outcome measures (ODI, NDI, QuickDASH, KOOS, LEFS and others) | WebPT 200+, MedBridge, Physitrack, Jane surveys ([MedBridge](https://www.medbridge.com/enterprise/patient-adherence-tracking/)) | No | Pain score only |
| Patient fills in questionnaires in the app before the visit | Physitrack PhysiApp, Jane intake | No | |
| Exercise video library, quick custom filming | Physitrack (18,000+ videos; custom in under 60 seconds), MedBridge (8,000+) | Partial | Library exists; video not confirmed |
| Patient logs adherence, pain and difficulty, with alerts | PhysiApp ([Physitrack](https://www.physitrack.com/insights/exercise-adherence-app-physical-therapy)) | Partial | "My exercises" exists in the app; logging not confirmed |
| Exercise plan sent on WhatsApp | Rehab My Patient, Physiqcian | No | |
| Hindi or regional-language exercise plans | Physitrack (Hindi only) | No | |
| Telerehab and group sessions | Physitrack video, Cliniko groups | No | |
| Plan-of-care review reminders | WebPT | No | |
| Camera-based motion capture | Physitrack ("coming soon") | No | |

### Analytics

| Feature | Who has it | Naad | Notes |
|---|---|---|---|
| Revenue by doctor and clinic | Eka, Practo Ray | Yes | |
| Treatment-effect analytics | Eka Doc Pro | No | |
| Online-presence analytics | Eka | No | |
| Graphical BI dashboards | Insta, KareXpert | Partial | |
| Plan-of-care completion, drop-off, package use | No leader shows all in one view | No | An open field |
| Cross-hospital benchmarks | Epic Cosmos (about 310M patients) | No | Long-term only |

### Compliance

| Feature | Who has it | Naad | Notes |
|---|---|---|---|
| Audit trail | MocDoc, Insta | Yes (stronger) | Naad's is hash-chained with an integrity check |
| India data residency | MocDoc, Ruby AI | Yes | Supabase in Mumbai |
| NABH software certification | Suvarna, Akhil Miracle (Advanced), MocDoc claims Advanced ([NABH](https://nabh.co/software/akhil-systems-pvt-ltd/)) | No | |
| ABDM certification | MocDoc, Eka, KareXpert (per a competitor) | No | |
| DPDP consent management | Only Ruby AI claims "DPDP-aligned" ([Google Play](https://play.google.com/store/apps/details?id=com.anuvansh.ruby&hl=en_IN)) | No | |
| Record-access log (who viewed what) | Not documented by vendors | No | |
| Security certificates (SOC 2, ISO 27001) | Nabla, MocDoc (ISO 27001) | No | |
| Daily backups | MocDoc | No | Free-tier database |

### Integrations

| Feature | Who has it | Naad | Notes |
|---|---|---|---|
| WhatsApp Business API, SMS | Eka, MocDoc, Practo Ray | No | Paid |
| Payment gateway | Jane, Practo Ray, healow | No | Paid |
| Partner labs and pharmacies | Eka (Metropolis, eVital, Pillo) | No | |
| Accounting software | MocDoc (Tally, SAP, Odoo) | No | |
| Medical device and imaging standards (HL7, DICOM) | Insta, KareXpert | No | |
| Developer API | Eka ABDM Connect API; Practo Ray has none | No | |
| Video calls | Eka (Google Meet) | No | |

## The 15 missing features that would matter most in an Indian clinic or nursing home

The ranking weighs three things: how often an Indian clinic or 10–50-bed nursing home meets the problem, how clearly the evidence shows users value the feature, and how directly it brings in or protects money.

| Rank | Missing feature | Why it matters | Evidence |
|---|---|---|---|
| 1 | Automatic WhatsApp and SMS messages (prescription PDF, reminders, report-ready, follow-up, medicine reminders) | WhatsApp is how Indian patients communicate. Reminders cut no-shows, the most direct way to protect revenue | Practo testimonial: no-shows down over 70% ([Practo Ray](https://www.practo.com/ray)). Eka testimonials praise WhatsApp broadcasts and medicine reminders ([eka.care](https://www.eka.care/)). MocDoc sends WhatsApp alerts ([MocDoc](https://mocdoc.com/)) |
| 2 | Ambient capture in Hindi, Marathi and other regional languages, plus Hinglish | Most Indian consultations mix languages. English-only capture loses the patient's own words | EkaScribe 15+ languages and the NHA pick ([eka.care](https://www.eka.care/); [ANI](https://aninews.in/news/business/ekacare-selected-as-a-technology-partner-for-national-health-authoritys-ambient-ai-enabled-voice-scribe-solution-for-doctors20261113114614/)). HealthPlix has 14,000+ doctors ([Sarvam](https://www.sarvam.ai/stories/HealthPlix)) |
| 3 | Prescription drafted from the visit, printed to NMC standards, with interaction and dose checks | The prescription is the main output of an Indian OPD. The NMC calls legible generic names mandatory | NMC Dec 2025 notice ([Careers360](https://news.careers360.com/nmc-medical-colleges-directive-sub-committee-dtc-monitor-prescription-legible-handwriting-generic-drugs-right-to-health)). Voice-to-prescription at EkaScribe and HealthPlix. Patient Square doesn't screen interactions ([Patient Square](https://patientsquare.com/in/blog/india-ai-scribe-comparison/)) |
| 4 | ABDM M1: create ABHA IDs and "Scan and Share" QR registration | Cuts queue time, unlocks DHIS incentive money, and is becoming expected | Queue drops from 30–40 to 5–10 minutes ([MoHFW](https://www.mohfw.gov.in/press-info/7908)). DHIS has paid over ₹107 crore to hospitals and ₹26 crore+ to software firms ([PIB](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2026/jul/doc202676912801.pdf)) |
| 5 | Cashless insurance desk: payer lists, pre-authorisation, co-pay, PM-JAY and NHCX | For nursing homes, inpatient revenue depends on insurance approvals and fast claims | MocDoc's NHCX pre-auth and claim tracking ([MocDoc](https://mocdoc.com/pmjay-integrated-hospital-software)). Insta's pre-auth amounts ([Practo Insta](https://www.practo.com/providers/clinics/insta)). The 1-hour IRDAI rule ([Ditto](https://joinditto.in/articles/health-insurance/hospital-tpa-desk/)) |
| 6 | Nursing charts (MAR, intake-output), a nurse role, and AI-drafted discharge summaries | Nursing homes cannot run wards on vitals alone. The discharge summary is a daily bottleneck | MocDoc nursing station ([MocDoc](https://mocdoc.com/india/ts/hospital-software-hyderabad)). Epic: discharge summaries 20–30% faster ([Healthcare IT News](https://www.healthcareitnews.com/news/epic-unveils-ai-agents-showcases-new-foundational-models)) |
| 7 | Auto-scored physio outcome measures, charted over time | Shows the patient and the referring doctor that therapy works, which drives renewals and referrals | WebPT 200+ auto-scored tests ([WebPT](https://webpt.com/products/emr)). MedBridge library ([MedBridge](https://www.medbridge.com/enterprise/patient-adherence-tracking/)). Eka sells "treatment efficacy analytics" ([Eka pricing](https://eka.care/practice-management/plan-pricing)) |
| 8 | Home exercise plans on WhatsApp, with video and adherence tracking | About 70% of patients don't do their home programme as prescribed | Adherence figure ([UW thesis](https://digital.lib.washington.edu/researchworks/bitstreams/0c12cd6b-9f93-4820-a2ef-eb6c4f8ffc24/download)). WhatsApp delivery at Rehab My Patient and Physiqcian ([Rehab My Patient](https://www.rehabmypatient.com)). PhysiApp is rated 4.5 from 8,000+ reviews ([App Store](https://apps.apple.com/gb/app/physiapp/id1047722007)) |
| 9 | Upload paper reports and lab files with AI extraction; lab barcodes | Indian patients arrive with paper files. Lab results stored as free text can't be trended | HealthPlix digitising ([Capterra](https://www.capterra.com/p/10005728/HealthPlix/)). MocDoc lab barcodes and analyser links ([MocDoc](https://mocdoc.com/india/ts/hospital-software-hyderabad)) |
| 10 | Wider drug-interaction checks and "ask the chart" | Safety, and speed when a patient has a thick history | Eka CDSS and DocAssist ([eka.care](https://www.eka.care/); [Eka Doc](https://apps.apple.com/us/app/id1598859349)). athena Sage cites sources ([athenahealth](https://www.athenahealth.com/resources/blog/introducing-chart-assist-clinical-ai-assistant)) |
| 11 | Online payment links and pre-payment through a gateway | Manual UPI confirmation is slow and error-prone at volume | Practo Ray pre-payment and "collect dues in one click" ([Practo Ray](https://www.practo.com/ray)). healow text-to-pay ([healow](https://plus.healow.com/blog/whats-new-with-healow/)) |
| 12 | Pharmacy purchasing (PO, goods received, suppliers), reorder alerts, GST invoices, Schedule H register | Stops stock leakage and keeps the pharmacy legally compliant | MocDoc purchase and expiry reports ([MocDoc](https://mocdoc.com/india/ts/hospital-software-hyderabad)). Insta's "inventory leakages" pitch ([Practo Insta](https://www.practo.com/providers/clinics/insta)) |
| 13 | Physio body chart and ready regional assessment templates | Cuts the setup and typing that physios complain about | Cliniko and Jane body charts ([Cliniko help](https://help.cliniko.com/en/articles/2348486-using-body-charts-in-treatment-notes)). Jane setup complaint ([Capterra](https://capterra.com/p/178984/Jane-App/reviews/)) |
| 14 | Booking through Google, plus review prompts after visits | Brings new patients without a marketplace fee | Eka's Reserve with Google and Google-profile analytics, praised in testimonials ([eka.care](https://www.eka.care/)) |
| 15 | Teleconsultation and telerehab | Follow-ups and home physio for patients who live far away | Eka includes 200 free minutes ([Eka pricing](https://eka.care/practice-management/plan-pricing)). Physitrack video consults ([Physitrack](https://physitrack.com/)) |

Family or proxy accounts (MyChart), an AI voice receptionist (healow Genie, EkaAgents) and theatre scheduling (KareXpert) are just below this line. They matter more for larger hospitals than for the clinics and nursing homes Naad is aimed at.

## Eighteen ways to beat every competitor, checked against the evidence

The owner's eight proposed ideas hold up, but three need sharpening. **Ask-the-chart is not new in India**: Eka DocAssist already answers questions from the patient's records ([Eka Doc](https://apps.apple.com/us/app/id1598859349)). Naad's edge has to come from citing exact source records and from covering front-desk, pharmacy, ward and physio data that Eka's clinic tool does not hold. **Auto-scored outcome measures are not new globally**: WebPT has 200+ ([WebPT](https://get.webpt.com/outcomes/)). Naad wins on the Indian delivery around them: voice-filled, patient-completed on WhatsApp, charted against the smallest meaningful change, and shared with the referrer in one tap. **Hinglish in, English note out is already done** by Patient Square ([Patient Square](https://patientsquare.com/in/blog/india-ai-scribe-comparison/)). Naad's unique part is the second half: the same visit also produces the patient's instructions and prescription directions in Hindi or Marathi. Naad already writes advice in those languages, which no source shows as one end-to-end flow. The other five ideas (linked evidence, omission check, pre-visit brief with citations, DPDP-ready consent, all-in pricing) target gaps no Indian vendor documents.

| Priority | Idea | What it does | Competitor gap it exploits |
|---|---|---|---|
| 1 | **Omission check before sign-off** | Before signing, the doctor sees a short list of things said in the visit but missing from the note: allergies, dose changes, red flags, follow-up dates. Extends the existing quality gate | Omissions appeared in 18% of AI notes, more often than hallucinations (11.5%) ([JMIR 2026](https://medinform.jmir.org/2026/1/e86474)). In one study 83% of a product's errors were omissions ([PMC review](https://pmc.ncbi.nlm.nih.gov/articles/PMC12973079/)). Clinicians miss omissions more easily than errors ([arXiv](https://arxiv.org/pdf/2609.22239)). No vendor documents this check |
| 2 | **Linked evidence on every AI sentence** | Tap any line of the note to see and hear the matching part of the conversation | Only Abridge documents it ([Abridge](https://www.abridge.com/product)); no Indian scribe does |
| 3 | **Hinglish visit → English note + Hindi/Marathi patient instructions and Rx directions** | One recording produces the clinical record in English and the take-home sheet in the patient's language | Patient Square does the first half; Heidi writes patient instructions, but in English-market tools. Nobody documents both. Naad must first test its speech recognition on Hinglish against Eka's open-weight Parrotlet benchmark ([DEV Community](https://dev.to/shamuddin/ai-voice-scribe-for-clinics-ekacare-wins-nha-cost-rs-1499-2g7n)) |
| 4 | **Voice-drafted Rx checked against allergies, interactions and live pharmacy stock** | The draft prescription warns of clashes and shows whether the hospital pharmacy has the drug in stock, by batch | Patient Square drafts the Rx without interaction or dose screening ([Patient Square](https://patientsquare.com/in/blog/india-ai-scribe-comparison/)). Clinic scribes have no pharmacy behind them, while Naad already has stock by batch |
| 5 | **AI pre-visit brief with citations** | Turns the "Before you start" snapshot into a three-line AI summary. Every line links to its source visit, lab result, bill, ward stay or physio session | Epic Insights is huge in the US ([Epic](https://www.epic.com/epic/post/epic-ai-charting-rolls-out-alongside-an-expanding-set-of-built-in-ai-capabilities/)), and athena shows sources. No Indian vendor documents a cited brief. Naad's single database covers front desk to physio |
| 6 | **Ask-the-chart that cites records across departments** | "When was her last HbA1c, and did she collect her metformin?" answered with links to the lab row and the dispensing row | Eka DocAssist exists but sees only clinic data. Naad sees reception, pharmacy, ward and physio |
| 7 | **Physio voice fills structured ROM, MMT and special-test fields, with ready regional templates** | The physio speaks ("knee flexion 95 left, 130 right, Lachman positive") and the structured fields fill, with left-right comparison and change from the last session | No leader documents built-in goniometry or MMT fields. Jane reviewers dislike template setup. WebPT users call daily and progress notes "very redundant" ([Capterra WebPT](https://www.capterra.com/p/92920/WebPT/reviews/)) |
| 8 | **Outcome measures auto-scored, patient-completed, charted against the meaningful-change line, one-tap referrer share** | ODI, NDI, QuickDASH, KOOS Jr, LEFS and similar are sent to the patient before the visit and scored automatically. The chart shows whether the change clears the meaningful-change threshold. The referring doctor gets a WhatsApp-ready summary | Jane stores Physitrack outcomes only as an exported PDF ([Jane guide](https://jane.app/guide/physitrack-using-jane-physitrack-together)). Physiqcian exports PDF only. Licensing for some measures (KOOS, WOMAC) is unresearched |
| 9 | **No-login WhatsApp home programme in regional languages** | A link that opens the plan with no account, in Hindi, Marathi or another language, with short videos and a one-tap "done / pain 0–10 / too hard" reply | Login and registration problems were key barriers in the NHS Physitrack study ([PLOS Digital Health](https://uhra.herts.ac.uk/id/eprint/11467/1/journal.pdig.0000626.pdf)). Physitrack documents Hindi only, and no tool documents other Indian languages ([Physitrack](https://www.physitrack.com/insights/best-exercise-prescription-software-india)) |
| 10 | **Plan-of-care dashboard: sessions done vs planned, drop-off after sessions 2–3, package expiry, outcome change by condition** | Shows the physio and the owner who is drifting away before the package lapses | No source shows any leader with all of these in one view ([Physitrack India PMS](https://www.physitrack.com/insights/best-pms-for-physio-india)) |
| 11 | **DPDP-ready consent and record-access log** | Separate consents per purpose (recording, AI use, WhatsApp, data sharing) that can be withdrawn, notices in the patient's language, and a log the patient and admin can read showing who opened which record, sitting on the existing hash-chained audit log | KPMG and Mondaq list granular, withdrawable, multilingual consent as the DPDP requirement ([KPMG](https://kpmg.com/in/en/insights/2025/12/the-privacy-prescription-impact-of-dpdp-act-and-rules-in-healthcare-and-life-sciences-sector.html); [Mondaq](https://www.mondaq.com/india/privacy-protection/1666622/the-applicability-of-the-dpdp-act-in-hospitals-a-new-era-for-patient-data-protection)). MocDoc's compliance list omits DPDP ([MocDoc](https://mocdoc.com/india/ts/hospital-software-hyderabad)) |
| 12 | **All-in pricing with no add-ons** | One price per seat that includes scribe, front desk, pharmacy, ward, physio and patient app. Message costs pass through at cost and are shown openly | eCW users feel "nickel-and-dimed" and athena users report surprise costs ([TechTarget](https://www.techtarget.com/searchhealthit/news/366626047/How-6-ambulatory-EHR-providers-stack-up)). Eka sells pharmacy, form builder, website and own-number as separate add-ons ([Eka pricing](https://eka.care/practice-management/plan-pricing)). The market anchor is about ₹1,500 a month per doctor for the EMR and about ₹1,499 a month for a scribe alone |
| 13 | **Ambient discharge summary and nursing notes** | Drafts the hospital course and discharge summary from notes, ward vitals, medicines and ward rounds, cited line by line | Indian HMS vendors offer only "auto-filled" templates (MocDoc). Epic reports 20–30% faster discharge summaries with AI ([Healthcare IT News](https://www.healthcareitnews.com/news/epic-unveils-ai-agents-showcases-new-foundational-models)) |
| 14 | **Never lose a visit: record locally, upload when connected** | Audio is saved in chunks on the device and sent when the network returns | Eka's offline model is announced, not confirmed shipped ([BiotechReality](https://www.biotechreality.com/2026/02/eka-care-offline-medical-scribe-nvidia-india-ai.html)). KareXpert users complain of internet dependence ([SpotSaaS](https://www.spotsaas.com/product/karexpert/reviews)) |
| 15 | **AI quality scoreboard for admins** | Time from visit end to signed note, percentage of words edited, unedited-note rate, and omissions caught | Epic tracks edit counts ([MedTech Dive](https://medtechdive.com/news/epic-rolls-out-ai-charting-art-notetaking-documentation-scribe/811578)). The JMIR median of 9% of words edited is a ready benchmark ([JMIR](https://medinform.jmir.org/2026/1/e86474)). No Indian vendor publishes this |
| 16 | **Short notes by default, with voice edits** | Concise notes, a length setting, regenerate one section, "shorten the plan" | The main complaints in a JAMA Network Open study were note length and editing ([JAMA Netw Open](https://jamanetwork.com/journals/jamanetworkopen/fullarticle/2839929)). Heavy users' notes grew longer ([Epocrates](https://www.epocrates.com/online/article/ai-scribes-cut-documentation-time-but-dont-boost-productivity)) |
| 17 | **Test results explained to the patient in their language** | A short, plain Hindi or Marathi explanation in the patient app, approved by the doctor | Epic's drafts cut result follow-up messages by 32% ([Memorial Hermann](https://memorialhermann.org/about-us/newsroom/press-releases/epics-ai-tool-helps-patients-understand-test-results)). Keep them short, because AI replies elsewhere were longer and less readable ([JAMA Netw Open](https://jamanetwork.com/journals/jamanetworkopen/fullarticle/2821167)) |
| 18 | **One reception flow: ABHA Scan and Share → voice intake → token** | The patient scans the QR, the receptionist's voice intake fills the rest, and the token prints | Combines the ministry's queue-time claim ([MoHFW](https://www.mohfw.gov.in/press-info/7908)) with Naad's voice walk-in, which no competitor documents at reception |

## Build roadmap: the free wins first, paid channels after approval

The order follows a simple rule: first the things that make every Naad visit safer and faster at **no extra running cost**, then the paid channels Indian users expect, then the government registrations that take months. The notes give few hard costs for the paid items. Where none is given, the table says so rather than guessing.

| Phase | What to build | Why first | Paid service or registration? |
|---|---|---|---|
| **0 — Foundation (now)** | Move to a paid production database with backups before any real hospital goes live. Add an audio-retention setting and a per-visit recording consent screen | MocDoc advertises daily backups. A free database that pauses after idle days can't hold real patients | Yes: paid database. Cost is not in these notes; owner approval needed |
| **1 — Trust and speed (0–3 months, about $0 beyond AI usage)** | Omission check; linked evidence; short notes and voice edits; NMC-compliant prescription print (generic names in capitals, registration number, qualifications, letterhead); a wider interaction and allergy rule set plus a stock check on the Rx draft; cited pre-visit brief; AI quality scoreboard; DPDP consent and record-access log; offline chunked recording; free click-to-share WhatsApp links from the clinic's own phone (an inference: this avoids the Business API cost but is manual) | Shields the core feature against its known failure modes and sets Naad apart on safety in front of doctors | No. AI token use stays inside the existing per-hospital AI budget |
| **1P — Physio first wave (0–3 months, $0)** | Regional assessment templates (knee, shoulder, lumbar, cervical, ankle, neuro), structured ROM with left-right comparison and MMT 0–5, special-test pick lists, body chart, voice-filled fields, outcome measures (pain scale, ODI, NDI, QuickDASH, SPADI, LEFS, PSFS, Berg, timed up-and-go and 6-minute walk tests) with meaningful-change lines, patient-completed in the app, plan-of-care and drop-off dashboard | The daughter's daily work, and the clearest open field among competitors | No. Check licences for KOOS, WOMAC and FOTO first (not researched) |
| **2 — Indian languages and channels (3–6 months)** | Benchmark and add Hindi, Marathi and Hinglish capture; Hinglish → English note plus Hindi/Marathi instructions; WhatsApp Business API for prescription PDFs, reminders, report-ready alerts and the no-login home programme; SMS fallback; payment gateway pay-links | The top two gaps in the ranking. This is what Indian clinics compare products on | Yes: WhatsApp Business API (Eka passes on about **₹1 a message** and charges **₹24,999 a year** for a clinic's own number, [Eka pricing](https://eka.care/practice-management/plan-pricing)); SMS provider (cost not in notes; Practo bundles 8,000 SMS); payment gateway (cost not in notes); a possible change of speech-recognition vendor if Deepgram tests poorly on Hinglish (not researched). Pass message costs to clinics at cost, in keeping with all-in pricing |
| **3 — Nursing home depth (6–12 months)** | Nurse role; MAR; intake-output with 24-hour balance; rounds log; ambient discharge summary; lab file upload, AI extraction of paper reports, sample barcodes, formatted reports; pharmacy purchase orders, goods received, suppliers, reorder and expiry reports, Schedule H register, GST invoices; corporate and credit billing, co-pay, payer lists | Brings Naad up to MocDoc and Insta for 10–50-bed nursing homes | Mostly no. GST invoice rules need an accountant's check |
| **4 — Government rails (start paperwork in phase 2; go live in 6–12 months)** | ABDM M1 (ABHA creation and Scan and Share), then M2 (sending records with consent); HPR doctor sign-in; register each facility in HFR; claim DHIS incentives | Unlocks DHIS money (over ₹107 crore paid to hospitals and ₹26 crore+ to software firms, [PIB](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2026/jul/doc202676912801.pdf)) and the ministry's queue-time gains | Yes: government registration. Steps are sandbox build, at least two milestones, NHA testing, a **WASA security audit by an empanelled auditor**, a demo, then production keys ([Nirmitee](https://nirmitee.io/blog/abdm-integration-milestones-m1-m2-m3-m4-multi-software-guide)). The audit is a paid item; its cost is not in the notes |
| **5 — Insurance and accreditation (12+ months)** | NHCX digital pre-authorisation and claims for PM-JAY and private insurers; NABH HIS/EMR software certification (Basic first); ABDM M3 (fetching outside records); optional teleconsult, Google booking, analyser links | Big-ticket credibility for hospitals. The hardest step for most vendors is between M2 and M3 ([HMPI](https://hmpi.org/2026/07/09/from-infrastructure-to-impact-operationalizing-indias-ayushman-bharat-digital-mission/)) | Yes: NHCX onboarding and NABH certification. Costs are not in the notes. Video-call and Google integrations may carry usage costs |

On pricing, the evidence points to a simple, defensible offer. Indian clinic EMRs anchor around **₹1,000–2,000 a month per doctor** ([Techjockey](https://www.techjockey.com/detail/practo-ray); [FitGap](https://us.fitgap.com/products/ray-by-practo)). Scribes sell for **₹1,499 a month on their own** ([DEV Community](https://dev.to/shamuddin/ai-voice-scribe-for-clinics-ekacare-wins-nha-cost-rs-1499-2g7n)). Eka's five-doctor Clinic Pro costs **₹1,00,000 a year before add-ons** ([Eka pricing](https://eka.care/practice-management/plan-pricing)). Physitrack's solo India plan is **₹899 a month**, with the AI scribe extra ([Physitrack India PMS](https://www.physitrack.com/insights/best-pms-for-physio-india)). An all-in Naad seat priced near the EMR-plus-scribe total, with no add-ons, would be easy to compare against these.

## Caveats: mostly vendor claims, several blocked sites

Almost every feature claim in this report comes from the **vendor's own website, an app-store listing, a reseller directory (Techjockey, SaaSworthy, SoftwareSuggest, FitGap) or a competitor's comparison blog**. None of these is independent testing. Several comparison pages were written by rivals ranking themselves first. Patient Square compares Indian scribes, Physitrack ranks Indian physio software, MocDoc compares itself with KareXpert, and Commure reviews Sunoh and Heidi. They are useful for what a product claims to do, and unreliable for how well it works.

Review sites were largely blocked. Capterra (India and US) and G2 returned access errors for most Indian products, so **independent user complaints about Practo, Eka, HealthPlix, MocDoc and Insta are essentially missing**. The few ratings found are tiny samples, such as Eka Doc's 2.3/5 from three ratings ([App Store](https://apps.apple.com/us/app/id1598859349)), or look solicited: KareXpert's ten reviews in four days with no cons ([Techjockey](https://www.techjockey.com/reviews/karexpert-hospital-billing-software)). Several US vendor and news pages (athenahealth, Fierce Healthcare, BusinessWire, Healthcare IT News) were readable only as search snippets. No Reddit or Indian physiotherapist forum threads were retrieved.

Specific claims remain unverified:

| Claim | Status |
|---|---|
| HealthPlix language count | Sources say 11, 14 and 22 |
| Practo Ray price | Three different listings |
| Which vendors actually hold ABDM M1, M2 or M3 certification | The official NHA list could not be read |
| Whether Epic's ambient engine runs on Microsoft's | Contested |
| Whether Eka's offline scribe has shipped | Not confirmed |
| Whether DeepScribe now belongs to Abridge | Not confirmed |
| Current status of the NMC's 2023 suspension penalty for brand-name prescribing | Unclear ([Medical Dialogues](https://medicaldialogues.in/news/health/doctors/non-compliance-with-nmc-regulations-on-generic-prescriptions-is-professional-misconduct-attracts-disciplinary-action-health-ministry-160932)); NMC text was read only through news coverage |

No independent accuracy test exists for any Indian scribe, including EkaScribe and H.A.L.O. Eka's "lowest error rate" benchmark is its own. The 70% no-show reduction is one testimonial chosen by Practo.

The "Naad" column also has limits. It is based on the v0.13.1 feature list supplied for this report, not on testing the live app. Items marked "verify" need a code check before they are counted as gaps: AI-drafted prescriptions, AI-queued orders, NMC print format, offline recording and audio retention. Finally, "no competitor documents X" means the sources did not show it. It does not prove the feature is absent. A competitor could ship any of the "beat the best" ideas quietly, so speed matters more than secrecy.

## Conclusion

The research changes the picture of where Naad's advantage lies. A year ago, ambient listening alone might have been enough. Today Eka has the government's endorsement and HealthPlix has the doctor count, so Naad can't win as "the AI scribe". It can win as the **only system where the AI's work is checked, cited and joined up across the whole hospital**: the same recording powers the note, the prescription safety check against live stock, the patient's Hindi or Marathi instructions, the physio's scored outcomes and the discharge summary. The underlying evidence on AI notes, that omissions are the main danger and long notes the main complaint, is a design brief no competitor has publicly answered.

For the owner, the practical takeaway is that the first two phases cost almost nothing to run and turn Naad's existing strengths into visible safety and physio features. Money is needed only when Naad plugs into WhatsApp, payments and the government rails, and the DHIS incentive scheme partly offsets that cost for both the hospital and the software maker. For the daughter, the physio module is where Naad can lead soonest. The gap between "structure exists" and "voice fills scored, charted, WhatsApp-delivered outcomes in Marathi" is small in code and large in what patients and referring doctors will notice.
