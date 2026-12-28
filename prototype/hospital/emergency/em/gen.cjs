// Emergency sample patients. Levels and NEWS2 come from the repo's own triage engine (lib/triage), never typed here.
const {runTriage,scoreNews2}=require('../tri/eng.cjs');const fs=require('fs');
const T=s=>{const [d,t]=s.includes(' ')?s.split(' '):['15',s];const [h,m]=t.split(':').map(Number);return (+d-15)*1440+h*60+m};
const D=m=>{const d=Math.floor(m/1440);const x=((m%1440)+1440)%1440;return [`${15+d} Dec`,`${String(Math.floor(x/60)).padStart(2,'0')}:${String(x%60).padStart(2,'0')}`]};
const NURSE={h:'Nurse Harriet Auma',w:'Nurse Moses Wandera',t:'Nurse Christine Nabukenya'};
const AV={A:'Alert',C:'Confused',V:'Voice',P:'Pain',U:'Unresponsive'};
// sets: [time, rr, spo2, o2, sbp, dbp, hr, acvpu, temp, by]
const P=[
 {id:'e1',name:'Unknown adult',unknown:'Unknown adult, male, about 30',sex:'M',age:30,hno:'TEMP-0151',space:'Resus 1',arr:'10:02',mode:'Ambulance',cc:'Hit by a vehicle on the road',flags:{unresponsive:true},tri:'10:04',doc:'EB',docAt:'10:05',dec:'10:05',sp:'10:05',obs:'continuous',
  sets:[['10:04',28,91,1,92,58,128,'U',35.8,'t'],['10:16',26,95,1,98,60,122,'P',35.9,'h'],['10:26',24,96,1,104,64,116,'P',36.0,'h']],
  resus:{st:'active',mode:'Survey',trig:'Step-0 life threat',lead:'EB',at:'10:05'},
  probs:[['Major injury after a road crash','Working','clerking']],allergy:'Not recorded',wt:'Not recorded',ltc:[],
  res:[['Haemoglobin','9.4','g/dL','lo','10:22','To review'],['Blood group and crossmatch','Sent','','','10:08','Awaited'],['CT head','Sent','','','10:20','Awaited']],
  meds:[['Oxygen (as charted)','15 Dec','Dr Ronald Byaruhanga']],notes:[['Resus note','15 Dec 10:18','Dr Ronald Byaruhanga','Brought in by ambulance after being hit by a vehicle. No identity papers and nobody with the patient. Survey in progress on the resus desk. Temporary identity given at reception; police informed.']],next:'Survey in progress · CT head sent'},
 {id:'e2',name:'Livingstone Kaweesi',sex:'M',age:58,hno:'SMP-05211',space:'Resus 2',arr:'08:48',mode:'Private car',cc:'Collapsed at work, no pulse on arrival',flags:{cardiacArrestNoPulse:true},tri:'08:49',doc:'EA',docAt:'08:49',dec:'08:49',sp:'08:49',obs:'continuous',
  sets:[['09:20',22,94,1,96,58,112,'V',36.1,'w'],['09:50',20,96,1,104,62,104,'V',36.0,'w'],['10:20',18,97,1,110,66,98,'V',36.2,'w']],
  resus:{st:'active',mode:'Post-ROSC',trig:'Step-0 life threat',lead:'EA',at:'08:49'},
  probs:[['Cardiac arrest, circulation back at 09:06','Active','clerking'],['Hypertension','Continued','NCD register']],allergy:'None known',wt:'82 kg',ltc:['Hypertension'],
  res:[['12-lead ECG','See the report','','','09:12','Reviewed'],['Potassium','4.3','mmol/L','','09:30','Reviewed'],['Troponin','Positive','','crit','10:12','To review']],
  meds:[['Oxygen (as charted)','15 Dec','Dr Winnie Acen'],['Aspirin (dose as charted)','15 Dec','Dr Winnie Acen']],notes:[['Resus note','15 Dec 09:25','Dr Winnie Acen','No pulse on arrival at 08:48. Circulation back at 09:06. Post-arrest care continues on the resus desk. Cardiology opinion still to ask for.']],next:'Ask cardiology for an opinion'},
 {id:'e3',name:'Specioza Nakibuuka',sex:'F',age:71,hno:'SMP-05148',space:'Trolley 1',arr:'14 14:40',mode:'Private car',cc:'Fever and breathlessness for four days',tri:'14 14:52',doc:'EC',docAt:'14 15:20',dec:'14 15:50',sp:'14 15:58',obs:'4h',adm:{ward:'Ward 4',at:'14 20:10',status:'awaiting_bed'},
  sets:[['14 14:52',26,90,0,124,72,106,'A',38.7,'t'],['14 20:00',22,94,1,126,74,96,'A',38.1,'w'],['15 02:00',20,95,1,128,76,90,'A',37.6,'w'],['15 07:10',20,95,1,130,76,88,'A',37.4,'h']],
  probs:[['Community-acquired pneumonia','Working','clerking'],['Hypertension','Continued','NCD register']],allergy:'Penicillin (rash)',wt:'61 kg',ltc:['Hypertension'],
  res:[['Chest X-ray','See the report','','','14 17:05','Reviewed'],['White cell count','15.8','×10⁹/L','hi','14 16:40','Reviewed'],['Creatinine','96','µmol/L','','14 16:40','Reviewed']],
  meds:[['Oxygen (as charted)','14 Dec','Dr Stella Nakimera'],['Levofloxacin IV (dose as charted)','14 Dec','Dr Stella Nakimera']],notes:[['Emergency clerking','14 Dec 15:45','Dr Stella Nakimera','Four days of fever and cough, breathless since yesterday. Penicillin allergy recorded.'],['Decision to admit','14 Dec 20:10','Dr Esther Lamwaka','Admit to Ward 4. No bed free tonight.']],next:'Waiting for a bed on Ward 4'},
 {id:'e4',name:'Wilberforce Tenywa',sex:'M',age:45,hno:'SMP-05139',space:'Trolley 8',arr:'14 08:20',mode:'Walked in',cc:'Vomited blood twice',tri:'14 08:31',doc:'ED',docAt:'14 08:45',dec:'14 09:05',sp:'14 09:12',obs:'4h',
  sets:[['14 08:31',20,98,0,104,66,108,'A',36.7,'t'],['14 14:00',18,98,0,110,70,96,'A',36.8,'w'],['14 22:00',18,98,0,114,72,90,'A',36.7,'w'],['15 02:10',16,98,0,116,72,86,'A',36.6,'w'],['15 07:20',16,98,0,118,74,84,'A',36.6,'h']],
  probs:[['Upper gastrointestinal bleeding','Working','clerking']],allergy:'None known',wt:'70 kg',ltc:[],
  res:[['Haemoglobin','8.1','g/dL','lo','14 09:50','Reviewed'],['Haemoglobin','8.6','g/dL','lo','09:40','To review'],['Endoscopy','Sent','','','14 11:00','Awaited']],
  meds:[['IV fluids (as charted)','14 Dec','Dr Hassan Mugerwa'],['Omeprazole (dose as charted)','14 Dec','Dr Hassan Mugerwa']],notes:[['Emergency clerking','14 Dec 09:00','Dr Hassan Mugerwa','Vomited blood twice this morning. No more bleeding since arrival. For endoscopy on the next list.']],next:'Endoscopy list, afternoon'},
 {id:'e5',name:'Shamim Nakaweesa',sex:'F',age:29,hno:'SMP-05195',space:'Trolley 9',arr:'05:50',mode:'Private car',cc:'Fever, back pain and vomiting',tri:'06:02',doc:'EC',first:'EF',docAt:'06:20',dec:'06:45',sp:'06:52',obs:'4h',adm:{ward:'Ward 4',at:'08:35',status:'bed_allocated',bed:'Bed 30'},
  sets:[['06:02',22,97,0,102,60,112,'A',39.2,'t'],['08:10',20,98,0,108,64,98,'A',38.3,'h']],
  probs:[['Kidney infection (pyelonephritis)','Working','clerking']],allergy:'None known',wt:'58 kg',ltc:[],
  res:[['Pregnancy test, urine','Negative','','','06:25','Reviewed'],['Urinalysis','See the report','','pos','06:30','Reviewed'],['Blood culture','Sent','','','06:40','Awaited']],
  meds:[['IV fluids (as charted)','15 Dec','Dr Esther Lamwaka'],['Ceftriaxone IV (dose as charted)','15 Dec','Dr Esther Lamwaka'],['Paracetamol (dose as charted)','15 Dec','Dr Esther Lamwaka']],notes:[['Emergency clerking','15 Dec 06:40','Dr Esther Lamwaka','Two days of fever, right-sided back pain and vomiting. Not pregnant on testing.'],['Decision to admit','15 Dec 08:35','Dr Ronald Byaruhanga','Admit to Ward 4. Bed 30 allocated, being cleaned.']],next:'Move to Ward 4 · Bed 30 when it is ready'},
 {id:'e6',name:'Eriabu Kagimu',sex:'M',age:62,hno:'SMP-05208',space:'Trolley 4',arr:'08:55',mode:'Ambulance',cc:'Weak right arm and slurred speech since 07:30',disc:['focal_neuro_deficit'],tri:'08:59',doc:'EB',docAt:'09:04',dec:'09:15',sp:'09:18',obs:'hourly',
  sets:[['08:59',18,96,0,172,98,88,'A',36.7,'t'],['09:58',18,96,0,168,96,86,'A',36.7,'h']],
  probs:[['Suspected stroke','Working','clerking'],['Type 2 diabetes','Continued','NCD register']],allergy:'None known',wt:'76 kg',ltc:['Type 2 diabetes'],
  res:[['Blood glucose, bedside','8.4','mmol/L','','09:00','Reviewed'],['CT head','Sent','','','09:10','Awaited']],
  meds:[],notes:[['Emergency clerking','15 Dec 09:14','Dr Ronald Byaruhanga','Sudden right arm weakness and slurred speech at 07:30, seen by family. CT head requested. Nothing by mouth until the swallow is checked.']],next:'CT head report'},
 {id:'e7',name:'Jackson Muwonge',sex:'M',age:38,hno:'SMP-05203',space:'Trolley 10',arr:'07:10',mode:'Walked in',cc:'Wheeze and breathlessness since last night',tri:'07:18',doc:'ED',docAt:'08:05',dec:'08:15',sp:'08:20',obs:'hourly',
  sets:[['07:18',24,93,0,134,82,108,'A',36.9,'t'],['08:20',22,95,1,130,80,102,'A',36.9,'h'],['09:12',20,96,1,128,80,94,'A',36.8,'h']],
  probs:[['Asthma attack','Working','clerking'],['Asthma','Continued','NCD register']],allergy:'None known',wt:'68 kg',ltc:['Asthma'],
  res:[['Chest X-ray','See the report','','','09:55','To review'],['Eosinophils','0.9','×10⁹/L','hi','09:30','To review']],
  meds:[['Oxygen (as charted)','15 Dec','Dr Hassan Mugerwa'],['Salbutamol nebules (as charted)','15 Dec','Dr Hassan Mugerwa'],['Prednisolone (dose as charted)','15 Dec','Dr Hassan Mugerwa']],notes:[['Emergency clerking','15 Dec 08:14','Dr Hassan Mugerwa','Known asthma, ran out of inhalers a week ago. Speaking in full sentences after the second nebule.']],next:'Reassess after nebules'},
 {id:'e8',name:'Festus Kabuye',sex:'M',age:52,hno:'SMP-05210',space:'Trolley 7',arriving:true,arr:'08:40',mode:'Private car',cc:'Chest pain for two hours',disc:['cardiac_chest_pain'],tri:'08:46',doc:'EC',docAt:'08:58',dec:'09:10',sp:'09:15',obs:'hourly',
  sets:[['08:46',18,97,0,152,92,94,'A',36.6,'t'],['09:50',18,97,0,146,88,88,'A',36.6,'w']],
  probs:[['Chest pain, cause not settled','Working','clerking'],['Hypertension','Continued','NCD register']],allergy:'None known',wt:'88 kg',ltc:['Hypertension'],
  res:[['12-lead ECG','See the report','','','08:55','Reviewed'],['Troponin','Sent','','','09:05','Awaited']],
  meds:[['Aspirin (dose as charted)','15 Dec','Dr Stella Nakimera']],notes:[['Emergency clerking','15 Dec 09:08','Dr Stella Nakimera','Central chest pain since 06:40, easing. First ECG read; repeat with the second troponin.']],next:'Troponin result, then a repeat ECG'},
 {id:'e9',name:'Mastula Namayanja',sex:'F',age:24,hno:'SMP-05206',space:'Chair 1',arr:'08:12',mode:'Walked in',cc:'Vomiting and loose stools for a day',adj:3,tri:'08:24',doc:'EE',docAt:'09:20',dec:'09:35',sp:'09:36',obs:'4h',
  sets:[['08:24',18,98,0,100,64,98,'A',39.2,'t'],['09:40',16,98,0,108,68,92,'A',37.8,'h']],
  probs:[['Gastroenteritis with dehydration','Working','clerking']],allergy:'None known',wt:'54 kg',ltc:[],
  res:[['Pregnancy test, urine','Negative','','','08:50','Reviewed'],['Potassium','3.6','mmol/L','','10:05','To review'],['Malaria blood slide','Negative','','','09:15','Reviewed']],
  meds:[['IV fluids (as charted)','15 Dec','Dr Patience Aber']],notes:[['Emergency clerking','15 Dec 09:32','Dr Patience Aber','A day of vomiting and loose stools, no blood. Drinking small amounts. Written by the intern; senior review due.']],next:'Senior review of the intern’s plan'},
 {id:'e10',name:'Godwin Ssali',sex:'M',age:33,hno:'SMP-05204',space:'Chair 2',arr:'07:45',mode:'Walked in',cc:'Cut to the left hand from a panga',tri:'08:02',doc:'EE',docAt:'09:45',dec:'09:58',sp:'09:58',obs:'12h',
  sets:[['08:02',16,99,0,128,78,82,'A',36.6,'t']],
  probs:[['Cut to the left hand','Working','clerking']],allergy:'Not recorded',wt:'72 kg',ltc:[],
  res:[['Hand X-ray','Sent','','','10:00','Awaited']],
  meds:[['Tetanus vaccine (as charted)','15 Dec','Dr Patience Aber']],notes:[['Emergency clerking','15 Dec 09:55','Dr Patience Aber','Cut across the left palm this morning. Fingers move and feel normally. X-ray before closing the wound.']],next:'Hand X-ray, then close the wound'},
 {id:'e11',name:'Yokana Byekwaso',sex:'M',age:66,hno:'SMP-05200',space:'Chair 3',arr:'06:55',mode:'Private car',cc:'Cannot pass urine since last night',disc:['severe_pain'],tri:'07:08',doc:'ED',first:'EF',docAt:'07:30',dec:'07:45',sp:'07:46',obs:'4h',
  sets:[['07:08',18,97,0,148,86,92,'A',36.8,'t'],['08:30',16,98,0,136,80,78,'A',36.8,'w']],
  probs:[['Retention of urine','Working','clerking']],allergy:'None known',wt:'69 kg',ltc:[],
  res:[['Creatinine','104','µmol/L','','09:20','To review'],['Urinalysis','See the report','','','08:40','Reviewed']],
  meds:[],notes:[['Emergency clerking','15 Dec 07:44','Dr Esther Lamwaka','No urine since last night. Catheter passed with relief of pain. Kidney function sent.']],next:'Read the creatinine, then plan for home'},
 {id:'e12',name:'Jolly Tumuhairwe',sex:'F',age:48,hno:'SMP-05207',space:'',arr:'08:30',mode:'Private car',cc:'Vomiting, thirst and fast breathing',tri:'08:38',doc:'EC',docAt:'09:25',dec:'09:40',wait:['no_free_bed','On a trolley beside the nurses’ station'],obs:'hourly',glu:24.6,
  sets:[['08:38',26,97,0,106,66,114,'A',36.9,'t'],['09:45',24,97,0,110,68,108,'A',36.8,'w']],
  probs:[['High blood glucose, ketoacidosis suspected','Working','clerking'],['Type 2 diabetes','Continued','NCD register']],allergy:'None known',wt:'74 kg',ltc:['Type 2 diabetes'],
  res:[['Blood glucose, bedside','24.6','mmol/L','','08:38','Reviewed'],['Ketones, urine','Positive','','pos','09:10','Reviewed'],['Potassium','5.1','mmol/L','','10:15','To review']],
  meds:[['IV fluids (as charted)','15 Dec','Dr Stella Nakimera'],['Insulin (as charted)','15 Dec','Dr Stella Nakimera']],notes:[['Emergency clerking','15 Dec 09:38','Dr Stella Nakimera','Two days of thirst and vomiting; insulin ran out last week. Fluids and insulin started on the trolley.']],next:'A monitored bed'},
 {id:'e13',name:'Ismail Kyeyune',sex:'M',age:27,hno:'SMP-05205',space:'',arr:'08:05',mode:'Walked in',cc:'Fever and headache for three days',tri:'08:16',doc:'EE',docAt:'10:02',dec:'10:12',wait:['floor',''],obs:'4h',
  sets:[['08:16',20,97,0,100,64,99,'A',39.2,'t']],
  probs:[['Malaria','Working','clerking']],allergy:'None known',wt:'63 kg',ltc:[],
  res:[['Malaria blood slide','Positive','','pos','09:30','Reviewed'],['Haemoglobin','11.2','g/dL','lo','09:35','Reviewed']],
  meds:[['Artesunate (dose as charted)','15 Dec','Dr Patience Aber'],['Paracetamol (dose as charted)','15 Dec','Dr Patience Aber']],notes:[['Emergency clerking','15 Dec 10:10','Dr Patience Aber','Three days of fever and headache, neck soft, alert. Blood slide positive.']],next:'A bed or a chair'},
 // crowding: more patients than spaces, and the things that hold care up
 {id:'e25',name:'Scovia Atim',sex:'F',age:19,hno:'SMP-05214',space:'',arr:'09:25',mode:'Motorcycle taxi',cc:'Drank farm pesticide about an hour before coming',tri:'09:28',doc:'ED',docAt:'09:34',dec:'09:40',wait:['extra_bed','Mattress beside Trolley 4'],obs:'hourly',
  sets:[['09:28',22,94,0,104,62,58,'A',36.4,'t'],['10:18',26,91,0,98,58,52,'C',36.3,'w']],
  probs:[['Pesticide poisoning, organophosphate suspected','Working','clerking']],allergy:'None known',wt:'52 kg',ltc:[],res:[],
  meds:[['Atropine (dose as charted)','15 Dec','Dr Hassan Mugerwa']],notes:[['Emergency clerking','15 Dec 09:38','Dr Hassan Mugerwa','Drank pesticide at home after a quarrel. Small pupils, wet chest, slow pulse. Mother is with her.']],next:'Reassess after atropine'},
 {id:'e26',name:'Denis Okello',sex:'M',age:34,hno:'SMP-05215',space:'',arr:'09:32',mode:'Referred in, health centre IV',cc:'Snake bite to the right foot, swelling rising',tri:'09:40',doc:'EE',docAt:'09:55',dec:'10:05',wait:['floor',''],obs:'hourly',
  sets:[['09:40',20,97,0,118,76,104,'A',37.0,'t']],
  probs:[['Snake bite with spreading swelling','Working','clerking']],allergy:'None known',wt:'70 kg',ltc:[],res:[['Whole blood clotting test (20 minutes)','Sent','','','10:00','Awaited']],
  meds:[],notes:[['Emergency clerking','15 Dec 10:03','Dr Patience Aber','Bitten in the garden at about 07:00. Referral letter seen. Swelling to mid calf.']],next:'Antivenom is not in the unit'},
 // the desk's own emergency consult samples (x3, x4, xn1): same people, same words, seen here from the emergency side
 {id:'e22',name:'Patrick Lubega',sex:'M',age:61,hno:'SMP-05749',space:'Trolley 3',arr:'10:07',mode:'Private car',cc:'Chest pain for 1 hour',disc:['cardiac_chest_pain'],tri:'10:12',doc:'ED',docAt:'10:15',dec:'10:18',sp:'10:18',obs:'hourly',ask:'Cardiology · 10:20',
  sets:[['10:12',18,95,0,106,68,96,'A',36.8,'t'],['10:20',18,95,0,108,70,94,'A',36.8,'w']],allergy:'None known',wt:'Not recorded',ltc:['Hypertension'],probs:[['Chest pain, cause not known yet','Active','emergency unit']],res:[['12-lead ECG','See the report','','','10:16','Reviewed'],['Troponin I (high-sensitivity)','Pending','','','10:30','Awaited']],meds:[['Aspirin','15 Dec','Dr Hassan Mugerwa']],notes:[['Emergency unit','15 Dec 10:25','Dr Hassan Mugerwa','Chest pain for 1 hour. ECG done. (sample)']],next:'Cardiology review'},
 {id:'e23',name:'Ronald Kato',sex:'M',age:58,hno:'SMP-06271',space:'Trolley 5',arr:'09:20',mode:'Private car',cc:'Confused, brought in by family',con:'C',tri:'09:28',triBy:'t',doc:'EB',docAt:'09:36',dec:'09:42',sp:'09:42',obs:'hourly',ask:'Gastroenterology and hepatology · 09:45',
  sets:[],allergy:'Not recorded',wt:'Not recorded',ltc:['Chronic liver disease'],probs:[['Confused and sleepy, known liver disease','Active','emergency unit']],res:[['Bedside glucose','Recorded · value left out of the sample','','','09:42','Reviewed']],meds:[],notes:[['Emergency unit','15 Dec 09:40','Dr Ronald Byaruhanga','Brought in confused by family. (sample)']],next:'Gastro review'},
 {id:'e24',name:'Brian Okot',sex:'M',age:33,hno:'SMP-07290',space:'Trolley 2',arr:'09:50',mode:'Ambulance',cc:'Fits',flags:{activeSeizure:true},tri:'09:51',triBy:'t',doc:'EA',docAt:'09:52',dec:'10:00',sp:'10:00',obs:'continuous',ask:'Neurology · 10:10',
  sets:[],allergy:'Not recorded',wt:'Not recorded',ltc:[],probs:[['Fits, cause not known yet','Active','emergency unit']],res:[],meds:[],notes:[],next:'Neurology review'},
 // triaged, waiting for a doctor: no stay yet
 {id:'e14',name:'Perusi Nabwire',sex:'F',age:55,hno:'SMP-05212',arr:'10:05',mode:'Private car',cc:'Tight chest pain into the left arm',disc:['cardiac_chest_pain'],tri:'10:11',sets:[['10:11',20,96,0,158,94,98,'A',36.7,'t']],allergy:'None known',wt:'80 kg',ltc:['Hypertension'],probs:[],res:[],meds:[],notes:[],next:'To see'},
 {id:'e15',name:'Derrick Mawanda',sex:'M',age:21,hno:'SMP-05209',arr:'09:02',mode:'Walked in',cc:'Pain low on the right of the belly',disc:['severe_pain'],tri:'09:14',sets:[['09:14',18,98,0,122,74,96,'A',37.9,'t']],allergy:'Not recorded',wt:'65 kg',ltc:[],probs:[],res:[],meds:[],notes:[],next:'To see'},
 {id:'e16',name:'Teopista Nansamba',sex:'F',age:41,hno:'SMP-05202',arr:'08:28',mode:'Walked in',cc:'Twisted ankle, can stand on it',tri:'08:44',sets:[['08:44',16,99,0,126,80,76,'A',36.5,'t']],allergy:'None known',wt:'66 kg',ltc:[],probs:[],res:[],meds:[],notes:[],next:'To see'},
 {id:'e27',name:'Bosco Turyasingura',sex:'M',age:26,hno:'SMP-05216',arr:'09:44',mode:'Brought by police',cc:'Cut to the scalp after an assault',tri:'09:48',sets:[['09:48',18,98,0,128,82,92,'A',36.8,'w']],allergy:'Not recorded',wt:'Not recorded',ltc:[],probs:[],res:[],meds:[],notes:[],next:'To see'},
 {id:'e28',name:'Prossy Namutebi',sex:'F',age:22,hno:'SMP-05217',arr:'09:50',mode:'Walked in',cc:'Sickle cell disease, severe bone pain since last night',disc:['severe_pain'],tri:'09:57',sets:[['09:57',22,95,0,112,70,112,'A',37.8,'w']],allergy:'None known',wt:'49 kg',ltc:['Sickle cell disease'],probs:[],res:[],meds:[],notes:[],next:'To see'},
 {id:'e29',name:'Ritah Kyomugisha',sex:'F',age:31,preg:'about 34 weeks',hno:'SMP-05218',arr:'10:12',mode:'Referred in, health centre III',cc:'Pregnant, severe headache and blurred vision',disc:['obstetric_severe_htn'],tri:'10:16',sets:[['10:16',20,98,0,172,114,96,'A',36.9,'t']],allergy:'None known',wt:'74 kg',ltc:[],probs:[],res:[],meds:[],notes:[],next:'To see'},
 // arrived, waiting for the triage nurse
 {id:'e17',name:'Nathan Ssebaggala',sex:'M',age:36,hno:'SMP-05213',arr:'10:21',mode:'Walked in',cc:'Fever',intake:'awaiting_triage',sets:[],allergy:'Not recorded',wt:'Not recorded',ltc:[],probs:[],res:[],meds:[],notes:[],next:'Triage nurse'},
 // on the way
 {id:'e18',name:'Efrance Kobusinge',sex:'F',age:47,hno:'SMP-04977',mode:'Ambulance',cc:'Burns to both hands and forearms, cooking fire',intake:'declared',said:'10:19',sets:[],allergy:'None known',wt:'Not recorded',ltc:[],probs:[],res:[],meds:[],notes:[],next:'On the way'},
 {id:'e30',name:'Lydia Nakabuye',sex:'F',age:26,hno:'SMP-05219',mode:'Ambulance',cc:'Heavy bleeding after giving birth this morning',intake:'declared',said:'10:12',sets:[],allergy:'Not known',wt:'Not recorded',ltc:[],probs:[],res:[],meds:[],notes:[],next:'On the way'},
 {id:'e31',name:'Unknown man',unknown:true,sex:'M',age:35,hno:'SMP-05220',mode:'Police pickup',cc:'Hit by a car, leg deformed, talking',intake:'declared',said:'10:24',sets:[],allergy:'Not known',wt:'Not recorded',ltc:[],probs:[],res:[],meds:[],notes:[],next:'On the way'},
 {id:'e32',name:'Moses Wamala',sex:'M',age:58,hno:'SMP-05221',mode:'Ambulance',cc:'Chest pain with sweating since 09:30',intake:'declared',said:'10:22',sets:[],allergy:'Not known',wt:'Not recorded',ltc:[],probs:[],res:[],meds:[],notes:[],next:'On the way'},
 {id:'e33',name:'Unknown woman',unknown:true,sex:'F',age:40,hno:'SMP-05222',mode:'Ambulance',cc:'Collapsed at home, no pulse, crew giving CPR',intake:'declared',said:'10:25',sets:[],allergy:'Not known',wt:'Not recorded',ltc:[],probs:[],res:[],meds:[],notes:[],next:'On the way'},
 {id:'e34',name:'Joan Akello',sex:'F',age:33,hno:'SMP-05223',mode:'Private car',cc:'Asthma attack, short sentences only',intake:'declared',said:'10:27',sets:[],allergy:'Not known',wt:'Not recorded',ltc:[],probs:[],res:[],meds:[],notes:[],next:'On the way'},
 {id:'e35',name:'Peter Ochan',sex:'M',age:24,hno:'SMP-05224',mode:'Ambulance',cc:'Motorcycle crash, head injury, confused',intake:'declared',said:'10:20',sets:[],allergy:'Not known',wt:'Not recorded',ltc:[],probs:[],res:[],meds:[],notes:[],next:'On the way'},
 {id:'e36',name:'Grace Nalubega',sex:'F',age:67,hno:'SMP-05225',mode:'Ambulance',cc:'Weak right arm and face since 09:40',intake:'declared',said:'10:18',sets:[],allergy:'Not known',wt:'Not recorded',ltc:[],probs:[],res:[],meds:[],notes:[],next:'On the way'},
 {id:'e37',name:'Isaac Mugisha',sex:'M',age:45,hno:'SMP-05226',mode:'Ambulance',cc:'Vomiting blood, sent by a health centre',intake:'declared',said:'10:14',sets:[],allergy:'Not known',wt:'Not recorded',ltc:[],probs:[],res:[],meds:[],notes:[],next:'On the way'},
 {id:'e38',name:'Sarah Achan',sex:'F',age:29,hno:'SMP-05227',mode:'Ambulance',cc:'Fall from a ladder, broken lower leg',intake:'declared',said:'10:16',sets:[],allergy:'Not known',wt:'Not recorded',ltc:[],probs:[],res:[],meds:[],notes:[],next:'On the way'},
 // ended today
 {id:'e19',name:'Rashid Kiwanuka',sex:'M',age:31,hno:'SMP-05187',arr:'01:15',mode:'Walked in',cc:'Allergic rash after a meal',disc:[],tri:'01:22',doc:'EF',docAt:'01:40',dec:'01:50',sp:'01:52',lastSp:'Chair 4',end:['home','07:40'],sets:[['01:22',20,97,0,124,76,100,'A',36.8,'t'],['06:30',16,99,0,126,78,78,'A',36.6,'w']],allergy:'Groundnuts (rash)',wt:'70 kg',ltc:[],probs:[['Allergic reaction','Resolved','clerking']],res:[],meds:[],notes:[['Going home','15 Dec 07:35','Dr Esther Lamwaka','Rash gone, watched for five hours, no return of symptoms.']],next:'Ended'},
 {id:'e20',name:'Gerald Mpagi',sex:'M',age:59,hno:'SMP-05176',arr:'14 19:30',mode:'Ambulance',cc:'Swollen legs and breathless lying flat',tri:'14 19:41',doc:'EF',docAt:'14 20:05',dec:'14 20:30',sp:'14 20:34',lastSp:'Trolley 6',end:['admitted','09:25'],adm:{ward:'Ward 6',at:'14 23:10',status:'ended'},sets:[['14 19:41',24,92,0,138,84,104,'A',36.6,'t'],['15 06:10',20,95,1,130,80,90,'A',36.6,'w']],allergy:'None known',wt:'79 kg',ltc:['Heart failure'],probs:[['Heart failure, worse','Working','clerking']],res:[],meds:[],notes:[['Decision to admit','14 Dec 23:10','Dr Esther Lamwaka','Admit to Ward 6.']],next:'Ended'},
 {id:'e21',name:'Immy Kansiime',sex:'F',age:26,hno:'SMP-05191',arr:'04:20',mode:'Walked in',cc:'Headache',tri:'04:33',end:['left_before_completion','06:10'],sets:[['04:33',16,99,0,118,74,80,'A',36.7,'t']],allergy:'None known',wt:'57 kg',ltc:[],probs:[],res:[],meds:[],notes:[],next:'Ended'}
];
const out=[],vit={};let k=0;
for(const p of P){
 const vv=x=>({respiratoryRate:x?.[1]??null,spo2:x?.[2]??null,oxygen:x?(x[3]?'oxygen':'air'):null,systolicBp:x?.[4]??null,diastolicBp:x?.[5]??null,pulse:x?.[6]??null,consciousness:x?.[7]??p.con??null,temperature:x?.[8]??null,bloodGlucose:p.glu??null});
 const sets=p.sets.map(s=>({s,n:scoreNews2({...vv(s),spo2Scale:'scale1'})}));
 if(p.tri){const t=p.sets.find(x=>x[0]===p.tri),r=runTriage({context:{ageYears:p.age,pregnancy:p.preg?'pregnant':'not_pregnant',reproductiveAgeFemale:p.sex==='F'&&p.age<50,spo2Scale2Enabled:false},vitals:vv(t),lifeThreatFlags:p.flags||{},presentDiscriminators:p.disc||[]});
  const N=scoreNews2({...vv(t),spo2Scale:'scale1'});
  p.level=r.level;p.scored=r.lifeThreat?null:r.scoreAcuity;p.prov=!r.lifeThreat&&!!N.provisional;p.tv=!!t;p.tcon=p.con?AV[p.con]:null;p.triBy=NURSE[p.triBy||(t&&t[9])||'t'];
  p.why=r.lifeThreat?r.lifeThreatReasons:r.firedDiscriminators.length?r.firedDiscriminators.map(d=>d.label):r.scoreAcuity>r.level?['Danger-zone vital signs']:[t?`NEWS2 ${N.total}`:'Not alert (ACVPU C)'];}
 const n=x=>x.n.total, w=t=>t>=7?'High':t>=5?'Medium':'Low';
 vit[p.id]=sets.map(x=>{const [d,t]=D(T(x.s[0]));const N=n(x)??'';return [d,t,x.s[1],x.s[2],x.s[3],x.s[4],x.s[5],x.s[6],AV[x.s[7]],x.s[8],N,N===''?'':w(N),NURSE[x.s[9]]]});
 const last=vit[p.id].at(-1);
 for(const f of ['arr','tri','docAt','dec','sp','said'])if(p[f])p[f]=T(p[f]);
 if(p.adm)p.adm.at=T(p.adm.at);if(p.resus)p.resus.at=T(p.resus.at);if(p.end)p.end[1]=T(p.end[1]);
 p.res=p.res.map(r=>{const [d,t]=D(T(r[4]));return [`er${++k}`,r[0],r[1],r[2],r[3],d==='15 Dec'?t:`${d} ${t}`,r[5]]});
 p.meds=p.meds.map(m=>[m[0],'Started',m[1],m[2]]);
 p.news=last?{s:last[10],w:last[11],at:last[1]}:null;
 p.obsEvery=p.obs;delete p.obs;delete p.sets;delete p.con;delete p.flags;delete p.disc;delete p.adj;out.push(p);
 console.log(p.id.padEnd(4),p.name.padEnd(22),p.level?`L${p.level}`:'--',vit[p.id].map(v=>v[10]).join('>'),'|',(p.why||[]).join('; '));
 delete p.reason;
}
fs.writeFileSync('data.js','/* Generated by gen.cjs. Levels and NEWS2 from the repo\'s triage engine (lib/triage). Sample. */\nvar EUPTS = '+JSON.stringify(out).replace(/},{"id"/g,'},\n{"id"')+';\nvar EU_VIT = '+JSON.stringify(vit).replace(/],"e/g,'],\n"e')+';\n');
