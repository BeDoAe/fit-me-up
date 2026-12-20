import { loadAll, persistPath, importAll, exportAll, keepData } from "./store.js";
import { initCloud, cloudSave, onUser, onRemote, signOut, cloudEnabled, currentUser, linkState, linkWithCode, startPairing } from "./pcsync.js";
import { MEAS, household } from "./ai/measures.js";
const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
const iso=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const today=()=>iso(new Date());
const parseISO=k=>{const[y,m,d]=k.split("-").map(Number);return new Date(y,m-1,d)};
const addDays=(k,n)=>{const d=parseISO(k);d.setDate(d.getDate()+n);return iso(d)};
const dd=(a,b)=>Math.round((parseISO(a)-parseISO(b))/864e5);
const fmtD=(k,o)=>parseISO(k).toLocaleDateString("en-GB",o);
const BASE={heightCm:170,startWeight:80,startDate:today()};
const DEF_SCHED={0:"R",1:"B",2:"R",3:"C",4:"R",5:"T",6:"A"};
const REDUCE=matchMedia("(prefers-reduced-motion: reduce)").matches;
let profile={...BASE},days={},photos={},ready=false,db=null,sample=null,photoOK=false,gymSid=null,figs=[],restEnd=0,restLabel="",audio=null,userName="",localMode=false;
const segs={food:"add",gym:"workout",progress:"body"};
const QUOTES=[
["Picture yourself at your engagement, comfortable and proud in what you wear. Today's choices build that day.","Your coach"],
["My courage always rises with every attempt to intimidate me.","Jane Austen, Pride and Prejudice (1813)"],
["Your favourite clothes will fit again. Every walk and every protein-first meal moves you closer.","Your coach"],
["I am no bird; and no net ensnares me.","Charlotte Brontë, Jane Eyre (1847)"],
["Confidence is built from promises you keep to yourself. Keep one today.","Your coach"],
["I'm not afraid of storms, for I'm learning how to sail my ship.","Louisa May Alcott, Little Women (1868)"],
["A heavy meal is one moment. The next meal is a fresh start.","Your coach"],
["Isn't it nice to think that tomorrow is a new day with no mistakes in it yet?","L. M. Montgomery, Anne of Green Gables (1908)"],
["Notice how your clothes feel this week, not only what the scale says.","Your coach"],
["Well done is better than well said.","Benjamin Franklin, Poor Richard's Almanack (1737)"],
["You are doing this because you deserve to feel good in your own skin.","Your coach"],
["No great thing is created suddenly, any more than a bunch of grapes or a fig.","Epictetus, Discourses"],
["Strong legs, strong back, strong mind. Lift with care today.","Your coach"],
["Do what you can, with what you have, where you are.","Quoted in Theodore Roosevelt, An Autobiography (1913)"],
["The goal is not a perfect day. It is the next good choice.","Your coach"],
["It is not because things are difficult that we do not dare; it is because we do not dare that they are difficult.","Seneca, Letters to Lucilius"]];

const FOODS=[["Baladi bread, 1 loaf",225,8],["Baladi bread, half",113,4],["Boiled egg, 1",75,6],["Foul, 5 spoons, little oil",190,11],["Taameya, 1 piece",60,2],["Areesh cheese, 100 g",100,15],["Grilled chicken breast, 150 g",250,45],["Chicken quarter with skin",320,30],["Grilled fish, 150 g",200,34],["Tuna in water, 1 can",120,26],["Tuna in oil, drained, 1 can",190,25],["Lean beef, 100 g",220,28],["Rice, 1 cup cooked",250,4],["Koshari, medium plate",650,20],["Oven potatoes with oil, 100 g",160,3],["Molokhia, 1 bowl",110,5],["Lentil soup, 1 bowl",180,11],["Green salad, big",60,3],["Plain yogurt, 1 cup",110,7],["Banana",105,1],["Apple",80,0],["Date, 1 large",65,0],["Pickled lemon, few pieces",20,0],["Tea with 1 sugar",20,0],["Oil, 1 tablespoon",120,0]];
const IDEAS=[["Meal 1","Tuna in water, 2 eggs, half a loaf, cucumber and tomato",395],["Meal 2","Tuna with lemon, cumin and onion, rocca salad, 1 tsp olive oil",200],["Meal 3","Tuna with 1 cup rice, cooked vegetables, big salad",450],["First meal","2 eggs, 4 spoons foul, half a loaf, cucumber and tomato",440],["First meal","Areesh cheese 150 g, 1 loaf, salad",430],["Lunch","Chicken breast 150 g, 1 cup rice, big salad, cooked vegetables",650],["Lunch","Grilled fish, 1 loaf, salad, tahini 1 spoon",580],["Lunch","Oven tray with chicken, half a plate of potatoes, salad",650],["Dinner","Tuna salad with half a loaf",300],["Dinner","Yogurt, 1 banana, 2 eggs",365],["Snack","Apple or 2 dates with yogurt",190]];

/* Exercise library: machine, muscles, how-to */
const EX={
tread:{name:"Treadmill walk",machine:"Treadmill",targets:["Heart and lungs","Legs","Fat burn"],steps:["Start the belt at 3 km/h, step on, then raise to 4–5 km/h.","Stand tall, look ahead and let your arms swing.","Hold the rails only to get on and off."],avoid:"Leaning on the rails. It cuts the calories you burn and strains your back."},
tread_incline:{name:"Treadmill incline walk",machine:"Treadmill",fig:"treadi",targets:["Glutes","Calves","Heart and lungs","Fat burn"],steps:["Set the incline to 4–6 and the speed to 4–5 km/h.","Stand tall and keep a steady pace you can hold.","Lower the incline if you need the rails."],avoid:"Hanging on to the rails."},
legpress:{name:"Leg press",machine:"45° leg press machine",kg:1,targets:["Quads","Glutes","Hamstrings"],steps:["Sit with your back and hips flat on the pad.","Feet hip-width apart in the middle of the platform.","Release the safety handles and lower slowly until your knees are at about 90°.","Push through your heels to straighten, without locking your knees.","Breathe out as you push."],avoid:"Lowering so far that your hips lift off the seat, or letting your knees fall inward."},
chestpress:{name:"Chest press",machine:"Seated chest press machine",kg:1,targets:["Chest","Front shoulders","Triceps"],steps:["Set the seat so the handles are level with mid-chest.","Back flat on the pad, feet flat on the floor.","Push the handles forward as you breathe out.","Stop just before your elbows lock, then return slowly over 2–3 seconds."],avoid:"Shrugging your shoulders up or arching your back off the pad."},
pulldown:{name:"Lat pulldown",machine:"Lat pulldown machine",kg:1,targets:["Lats","Upper back","Biceps"],steps:["Tuck your thighs under the pad.","Grip the bar a little wider than your shoulders.","Lean back slightly with your chest up.","Pull the bar to your upper chest, elbows down and back.","Let it rise slowly until your arms are straight."],avoid:"Pulling behind your neck or swinging your body to move the weight."},
rdl:{name:"Dumbbell Romanian deadlift",machine:"2 dumbbells",kg:1,targets:["Hamstrings","Glutes","Lower back"],steps:["Stand tall with a dumbbell in each hand in front of your thighs.","Soften your knees a little and keep them there.","Push your hips back and slide the weights down your legs, back flat.","Stop at mid-shin or when you feel a stretch behind your thighs.","Squeeze your glutes and drive your hips forward to stand."],avoid:"Rounding your back, or bending your knees into a squat."},
plank:{name:"Plank",machine:"Mat",targets:["Core","Shoulders"],steps:["Forearms on the floor, elbows under your shoulders.","Step your feet back so your body is a straight line from head to heels.","Squeeze your glutes and tighten your belly.","Breathe normally. Drop to your knees when your form slips."],avoid:"Hips sagging toward the floor or lifting high."},
goblet:{name:"Goblet squat to bench",machine:"1 dumbbell and a bench",kg:1,targets:["Quads","Glutes","Core"],steps:["Hold one dumbbell upright against your chest.","Feet a little wider than your shoulders, toes slightly out.","Sit back and down until you lightly touch the bench.","Keep your chest up and your knees following your toes.","Stand up by pushing through your whole foot."],avoid:"Dropping onto the bench or letting your heels lift."},
row:{name:"Seated cable row",machine:"Seated cable row machine",kg:1,targets:["Mid back","Lats","Biceps"],steps:["Sit tall with your feet on the plate and knees slightly bent.","Hold the handle with straight arms.","Pull it to your belly with your elbows close to your sides.","Squeeze your shoulder blades together for 1 second.","Let your arms straighten slowly without rounding your back."],avoid:"Rocking far back and forth to move the weight."},
shpress:{name:"Seated dumbbell shoulder press",machine:"2 dumbbells and an upright bench",kg:1,targets:["Shoulders","Triceps"],steps:["Set the bench upright and sit with your back against it.","Hold the dumbbells at shoulder height, palms forward.","Press up until your arms are almost straight.","Lower slowly to ear level."],avoid:"Arching your lower back. Keep your belly tight."},
legcurl:{name:"Seated leg curl",machine:"Seated leg curl machine",kg:1,targets:["Hamstrings"],steps:["Line your knees up with the machine's pivot.","The pad sits just above your heels and the thigh pad is snug.","Curl your heels down and back under the seat.","Return slowly over 2–3 seconds."],avoid:"Lifting your hips or jerking the weight."},
legext:{name:"Leg extension",machine:"Leg extension machine",kg:1,targets:["Quads"],steps:["Line your knees up with the pivot, pad on your lower shins.","Hold the side handles.","Straighten your legs and pause 1 second at the top.","Lower slowly. Keep the weight light."],avoid:"Heavy weight or fast reps. Skip it if your knees hurt."},
deadbug:{name:"Dead bug",machine:"Mat",targets:["Deep core"],steps:["Lie on your back with your arms straight up.","Lift your knees over your hips, bent at 90°.","Press your lower back into the floor.","Slowly lower one arm and the opposite leg until just above the floor.","Return and switch sides."],avoid:"Your lower back lifting off the floor. Move less if it does."},
climber:{name:"Climber machine intervals",machine:"Climber machine",targets:["Heart and lungs","Legs","Arms","Fat burn"],steps:["Hold the handles and stand tall.","Take short, steady steps with arms and legs moving together.","Go hard for 30 seconds, then easy for 60 seconds.","Keep your back straight and your core tight."],avoid:"Hunching over, or going all-out from the first second."},
bridge:{name:"Glute bridge",machine:"Mat",targets:["Glutes","Hamstrings"],steps:["Lie on your back, knees bent, feet flat and hip-width apart.","Press your heels down and lift your hips.","Stop when your shoulders, hips and knees make a straight line.","Squeeze your glutes for 2 seconds, then lower slowly."],avoid:"Arching your lower back at the top. For more challenge, rest your upper back on a bench (hip thrust)."},
incline:{name:"Incline dumbbell press",machine:"2 dumbbells and an incline bench",kg:1,targets:["Upper chest","Shoulders","Triceps"],steps:["Set the bench to about 30°.","Sit back with a dumbbell at each side of your chest.","Press up and slightly in until your arms are straight.","Lower slowly over 2–3 seconds."],avoid:"Bouncing the weights off your chest or flaring your elbows straight out."},
dbrow:{name:"One-arm dumbbell row",machine:"1 dumbbell and a bench",kg:1,targets:["Lats","Mid back","Biceps"],steps:["Put one hand on the bench, feet staggered, back flat.","Let the dumbbell hang under your shoulder.","Pull it toward your hip, elbow close to your body.","Lower until your arm is straight. Do all reps, then switch sides."],avoid:"Twisting your body to lift the weight."},
pallof:{name:"Cable Pallof press",machine:"Cable machine",kg:1,targets:["Core","Obliques"],steps:["Set the cable handle at chest height.","Stand side-on to the machine and step away until the cable is tight.","Hold the handle at your chest with both hands.","Press it straight out, hold 2 seconds, bring it back.","Do all reps, then turn and do the other side."],avoid:"Letting the cable twist you. Resisting the twist is the exercise."},
walk:{name:"Brisk walk",machine:"Track",targets:["Heart and lungs","Legs","Fat burn"],steps:["Walk fast enough that you can talk, but not sing.","Swing your arms and take quick, short steps.","Land on your heel and roll through your foot."],avoid:"Starting too fast. Build your pace over the first 5 minutes."},
easywalk:{name:"Easy walk",machine:"Track or street",fig:"walk",targets:["Recovery","Heart and lungs"],steps:["Walk at a relaxed pace.","Breathe easily and loosen your shoulders."],avoid:""},
stretch:{name:"Hip, leg and chest stretch",machine:"Mat",targets:["Hips","Legs","Chest"],steps:["Kneel into a lunge with your back knee on something soft.","Shift your hips forward until you feel a stretch at the front of the back hip.","Hold 30 seconds each side, then stretch your calves and chest."],avoid:"Bouncing. Stretch gently, never into pain."}};

/* Home workouts: with dumbbells, or with no equipment at all */
Object.assign(EX,{
bsquat:{name:"Bodyweight squat",machine:"No equipment",targets:["Quads","Glutes","Core"],steps:["Stand with your feet a little wider than your shoulders, toes slightly out.","Reach your arms forward to help you balance.","Sit your hips back and down as if sitting on a chair, chest up.","Go down until your thighs are about level with the floor, or as far as is comfortable.","Push through your whole foot to stand up."],avoid:"Letting your knees fall inward or your heels lift. Sit onto a chair if you are unsure."},
sitstand:{name:"Chair sit-to-stand",machine:"A sturdy chair, against a wall",targets:["Quads","Glutes"],steps:["Sit near the front of the chair, feet flat, hip-width apart.","Cross your arms over your chest.","Lean slightly forward and stand up without using your hands.","Sit back down slowly over 3 seconds."],avoid:"Dropping onto the chair or using a chair that slides."},
kneepush:{name:"Knee push-up",machine:"No equipment (a mat or towel under the knees)",targets:["Chest","Shoulders","Triceps","Core"],steps:["Kneel and place your hands under your shoulders.","Walk your knees back until your body is a straight line from head to knees.","Lower your chest toward the floor, elbows about 45° from your body.","Push the floor away to straighten your arms.","Do it against a wall if this is too hard at first."],avoid:"Hips sagging or poking up, or flaring your elbows straight out."},
lunge:{name:"Split squat",machine:"No equipment (hold a wall or chair for balance)",kg:1,targets:["Quads","Glutes","Balance"],steps:["Step one foot forward and keep the other behind, about a big stride apart.","Stand tall with your hands on your hips or on a wall.","Lower your back knee straight down toward the floor.","Keep your front knee above your ankle.","Push up through the front foot. Do all reps, then switch legs."],avoid:"Leaning forward or letting the front knee collapse inward. Skip it if your knees hurt."},
calfraise:{name:"Calf raise",machine:"No equipment (touch a wall for balance)",targets:["Calves"],steps:["Stand tall with your feet hip-width apart.","Rise up on your toes as high as you can.","Pause for 1 second at the top.","Lower slowly over 3 seconds."],avoid:"Rolling your ankles outward or bouncing."},
birddog:{name:"Bird dog",machine:"Mat",targets:["Core","Lower back","Glutes"],steps:["Start on your hands and knees, hands under shoulders, knees under hips.","Tighten your belly so your back stays flat.","Reach one arm forward and the opposite leg straight back.","Hold 2 seconds, then return and switch sides."],avoid:"Twisting your hips or arching your lower back."},
spress:{name:"Standing dumbbell shoulder press",machine:"2 dumbbells",kg:1,targets:["Shoulders","Triceps","Core"],steps:["Stand with your feet hip-width apart and a dumbbell at each shoulder.","Squeeze your glutes and tighten your belly.","Press the weights straight up until your arms are almost straight.","Lower slowly back to your shoulders."],avoid:"Leaning back or arching your lower back. Use a lighter weight."},
dbcurl:{name:"Dumbbell curl",machine:"2 dumbbells",kg:1,targets:["Biceps"],steps:["Stand tall with a dumbbell in each hand, arms by your sides.","Keep your elbows close to your ribs.","Curl the weights up toward your shoulders.","Lower slowly over 3 seconds."],avoid:"Swinging your body to lift the weight."},
march:{name:"March on the spot",machine:"No equipment",fig:"walk",targets:["Heart and lungs","Legs","Fat burn"],steps:["Stand tall and march in place, lifting your knees to hip height if you can.","Swing your arms.","Keep the pace steady so you can still talk."],avoid:"Holding your breath or hunching over."}
});
EX.hgoblet={...EX.goblet,fig:"goblet",machine:"1 dumbbell, and a chair to sit back onto"};
EX.hdbrow={...EX.dbrow,fig:"dbrow",machine:"1 dumbbell and a sturdy chair or bed to lean on"};

/* Sessions: [exercise, sets x reps, note, rest seconds, minutes] */
const SESSIONS={
A:{name:"Gym A",focus:"Legs, chest and back",kcal:450,items:[["tread","7 min","Warm up at an easy pace",0,7],["legpress","3 × 10–12","",90,6],["chestpress","3 × 10–12","",90,6],["pulldown","3 × 10–12","",90,6],["rdl","3 × 10","",90,6],["plank","3 × 20–30 sec","On knees is fine at first",45,4],["tread_incline","20 min","Steady pace",0,20]]},
B:{name:"Gym B",focus:"Squat, row and shoulders",kcal:430,items:[["tread","7 min","Warm up",0,7],["goblet","3 × 10","",90,6],["row","3 × 12","",90,6],["shpress","3 × 10","",90,6],["legcurl","3 × 12","",60,5],["deadbug","3 × 8 each side","",45,4],["climber","6 rounds","30 sec hard, 60 sec easy",0,9],["tread","10 min","Cool down",0,10]]},
C:{name:"Gym C",focus:"Glutes, chest and back",kcal:450,items:[["tread","7 min","Warm up",0,7],["bridge","3 × 12","",60,5],["incline","3 × 10","",90,6],["dbrow","3 × 12 each arm","",60,7],["legext","2 × 12","Light weight",60,3],["pallof","3 × 10 each side","",45,5],["tread_incline","25 min","Steady pace",0,25]]},
T:{name:"Track",focus:"Brisk walking outdoors",kcal:320,items:[["easywalk","5 min","Warm up",0,5],["walk","35 min","From week 5, add 1 minute of easy jogging every 5 minutes if your knees feel good",0,35],["stretch","5 min","30 sec each side",0,5]]},
R:{name:"Rest day",focus:"Walk and recover. Aim for 7,000 steps.",kcal:150,items:[["easywalk","30 min","Can be split into 3 walks",0,30],["stretch","5 min","",0,5]]}};
/* Home versions of Gym A, B and C: dumbbells, or no equipment. T and R stay the same. */
const ALT={
dumb:{
A:{name:"Home A, dumbbells",focus:"Legs, shoulders and core",kcal:300,items:[["march","5 min","Warm up",0,5],["hgoblet","3 × 10–12","",90,6],["rdl","3 × 10","",90,6],["spress","3 × 10","",90,6],["bridge","3 × 12","Hold a dumbbell on your hips when it gets easy",60,5],["plank","3 × 20–30 sec","On knees is fine at first",45,4],["easywalk","10 min","Cool down",0,10]]},
B:{name:"Home B, dumbbells",focus:"Back, arms and core",kcal:290,items:[["march","5 min","Warm up",0,5],["hdbrow","3 × 12 each arm","",60,7],["rdl","3 × 10","",90,6],["dbcurl","2 × 12","",60,4],["deadbug","3 × 8 each side","",45,4],["birddog","2 × 8 each side","",45,4],["stretch","5 min","30 sec each side",0,5]]},
C:{name:"Home C, dumbbells",focus:"Glutes, legs and shoulders",kcal:300,items:[["march","5 min","Warm up",0,5],["hgoblet","3 × 12","Lighter weight",60,6],["lunge","3 × 8 each leg","Holding dumbbells is optional",60,8],["bridge","3 × 15","",60,5],["spress","2 × 10","",60,4],["plank","3 × 20–30 sec","",45,4],["easywalk","10 min","Cool down",0,10]]}
},
home:{
A:{name:"Home A, no equipment",focus:"Legs, chest and core",kcal:240,items:[["march","5 min","Warm up",0,5],["bsquat","3 × 12","",60,5],["kneepush","3 × 8–10","Against a wall if too hard",60,5],["bridge","3 × 12","",45,4],["plank","3 × 20 sec","On knees is fine at first",45,4],["calfraise","2 × 15","",30,3],["stretch","5 min","30 sec each side",0,5]]},
B:{name:"Home B, no equipment",focus:"Legs, balance and core",kcal:230,items:[["march","5 min","Warm up",0,5],["sitstand","3 × 10","",60,5],["lunge","3 × 8 each leg","Hold a wall at first",60,7],["kneepush","3 × 8","",60,5],["deadbug","3 × 8 each side","",45,4],["birddog","2 × 8 each side","",45,4],["stretch","5 min","30 sec each side",0,5]]},
C:{name:"Home C, no equipment",focus:"Glutes, legs and chest",kcal:250,items:[["march","5 min","Warm up",0,5],["bsquat","3 × 15","",60,6],["bridge","3 × 15","",45,5],["kneepush","3 × 10","",60,5],["calfraise","2 × 15","",30,3],["plank","3 × 20–30 sec","",45,4],["easywalk","10 min","Cool down",0,10]]}
}};
const PLACES=[["gym","Gym"],["dumb","Home + dumbbells"],["home","Home, no equipment"]];
const gk=(sid,pl)=>({home:"h",dumb:"d"}[pl===undefined?profile.place:pl]||"")+sid;
function sess(sid,pl){pl=pl===undefined?profile.place:pl;return(pl&&ALT[pl]&&ALT[pl][sid])||SESSIONS[sid]}
const mins=s=>sess(s).items.reduce((t,x)=>t+x[4],0);
/* Animated how-to figures: start pose a, end pose b */
const WALKA="n:100,38 p:100,78 k:108,104 a:112,128 e:106,58 w:114,70 k2:94,104 a2:86,128 e2:94,58 w2:88,72";
const WALKB="n:100,38 p:100,78 k:94,104 a:86,128 e:94,58 w:88,72 k2:108,104 a2:112,128 e2:106,58 w2:114,70";
const STAND="n:100,38 p:100,78 k:102,104 a:100,130 k2:97,104 a2:94,130";
const MAT='<rect class="m" x="20" y="130" width="180" height="5" rx="2"/>';
const SEAT='<path class="pad" d="M68 48L71 100M70 104L102 104"/><path class="ml" d="M86 106L86 135"/>';
const CURLSEAT='<path class="pad" d="M64 48L72 98M72 102L118 102"/><path class="ml" d="M96 104L96 135"/>';
const TREAD='<rect class="m" x="40" y="128" width="140" height="7" rx="3"/><path class="ml" d="M172 128L160 58L138 62"/>';
const FIGS={
tread:{eq:TREAD,a:WALKA,b:WALKB,walk:1,period:1.3},
treadi:{eq:TREAD,a:WALKA,b:WALKB,walk:1,period:1.4,tilt:-7},
walk:{eq:"",a:WALKA,b:WALKB,walk:1,period:1.1,dy:6},
legpress:{eq:'<path class="pad" d="M58 66L80 110L108 112"/><path class="ml" d="M110 128L196 42M84 112L84 135M106 114L106 135"/>',a:"n:66,74 p:88,108 k:96,80 a:124,82 e:78,96 w:92,104",b:"n:66,74 p:88,108 k:113,93 a:138,72 e:78,96 w:92,104",att:{a:"sled"}},
chestpress:{eq:SEAT+'<path class="ml" d="M150 135L150 40L128 40"/>',a:"n:78,58 p:80,100 k:106,102 a:108,130 e:68,78 w:92,70",b:"n:78,58 p:80,100 k:106,102 a:108,130 e:100,62 w:124,62",att:{w:"grip"}},
pulldown:{eq:'<path class="pad" d="M74 108L106 108"/><rect class="m" x="106" y="88" width="20" height="8" rx="3"/><path class="ml" d="M88 112L88 135M142 135L142 6L104 6"/>',a:"n:84,62 p:90,104 k:116,102 a:118,130 e:94,40 w:100,18",b:"n:84,62 p:90,104 k:116,102 a:118,130 e:70,74 w:92,58",att:{w:"grip"},cable:[104,6]},
rdl:{eq:"",a:STAND+" e:100,58 w:100,80",b:"n:124,58 p:88,80 k:96,104 a:100,130 k2:92,104 a2:94,130 e:124,80 w:124,100",att:{w:"db"}},
plank:{eq:MAT,a:"n:62,106 p:110,113 k:140,121 a:168,128 e:62,128 w:84,130",b:"n:62,104 p:110,111 k:140,120 a:168,128 e:62,128 w:84,130",line:"a",period:4,hold:1},
goblet:{eq:'<rect class="m" x="56" y="112" width="26" height="23" rx="3"/>',a:STAND+" e:106,60 w:106,46",b:"n:92,70 p:78,108 k:106,100 a:100,130 k2:102,100 a2:96,130 e:102,90 w:100,76",att:{w:"db"}},
row:{eq:'<path class="pad" d="M54 114L100 114"/><path class="ml" d="M78 116L78 135M150 96L150 132"/><rect class="m" x="172" y="40" width="22" height="95" rx="3"/>',a:"n:80,68 p:80,110 k:112,96 a:146,116 e:100,78 w:122,84",b:"n:78,68 p:80,110 k:112,96 a:146,116 e:62,84 w:88,88",att:{w:"grip"},cable:[172,112]},
shpress:{eq:SEAT,a:"n:79,58 p:80,100 k:106,102 a:108,130 e:92,74 w:92,54",b:"n:79,58 p:80,100 k:106,102 a:108,130 e:86,38 w:86,16",att:{w:"db"}},
legcurl:{eq:CURLSEAT+'<rect class="m" x="102" y="83" width="22" height="7" rx="3"/>',a:"n:74,56 p:80,96 k:114,96 a:142,98 e:84,76 w:98,86",b:"n:74,56 p:80,96 k:114,96 a:112,124 e:84,76 w:98,86",att:{a:"pad"}},
legext:{eq:CURLSEAT,a:"n:74,56 p:80,96 k:114,96 a:112,124 e:84,76 w:98,86",b:"n:74,56 p:80,96 k:114,96 a:142,94 e:84,76 w:98,86",att:{a:"pad"}},
deadbug:{eq:MAT,a:"n:70,122 p:112,122 e:72,102 w:72,82 k:112,96 a:134,96 e2:72,102 w2:72,82 k2:112,96 a2:134,96",b:"n:70,122 p:112,122 e:54,110 w:36,118 k:132,110 a:158,118 e2:72,102 w2:72,82 k2:112,96 a2:134,96",period:4},
climber:{eq:'<path class="ml" d="M146 135L146 10"/>',a:"n:118,42 p:108,82 k:126,98 a:130,120 k2:112,108 a2:118,132 e:130,30 w:142,22 e2:132,50 w2:142,54",b:"n:118,42 p:108,82 k:112,108 a:118,132 k2:126,98 a2:130,120 e:132,50 w:142,54 e2:130,30 w2:142,22",walk:1,period:1.2},
bridge:{eq:MAT,a:"n:58,126 p:100,128 k:124,104 a:140,130 e:78,130 w:98,132",b:"n:58,126 p:100,106 k:126,100 a:140,130 e:78,130 w:98,132",line:"k"},
incline:{eq:'<path class="pad" d="M62 56L94 110L122 112"/><path class="ml" d="M100 114L100 135M74 80L70 135"/>',a:"n:74,66 p:100,106 k:126,104 a:130,130 e:70,88 w:86,70",b:"n:74,66 p:100,106 k:126,104 a:130,130 e:86,46 w:96,26",att:{w:"db"}},
dbrow:{eq:'<rect class="m" x="140" y="96" width="56" height="6" rx="3"/><path class="ml" d="M146 102L146 135M190 102L190 135"/>',a:"n:126,74 p:90,82 k:98,106 a:100,132 k2:78,106 a2:72,132 e2:138,88 w2:146,96 e:126,96 w:126,116",b:"n:126,74 p:90,82 k:98,106 a:100,132 k2:78,106 a2:72,132 e2:138,88 w2:146,96 e:104,66 w:112,88",att:{w:"db"}},
pallof:{eq:'<path class="ml" d="M24 135L24 20"/><circle class="m" cx="24" cy="58" r="5"/>',a:STAND+" e:108,62 w:112,54",b:STAND+" e:120,56 w:142,56",att:{w:"grip"},cable:[24,58]},
stretch:{eq:MAT,a:"n:104,58 p:100,98 k:126,100 a:128,130 k2:92,130 a2:66,132 e:112,78 w:102,94",b:"n:110,60 p:106,100 k:128,100 a:128,130 k2:96,130 a2:68,132 e:118,80 w:108,96",period:5,hold:1}};
const CHAIR='<path class="pad" d="M48 112L90 112"/><path class="ml" d="M52 114L52 135M86 114L86 135M50 112L48 76"/>';
Object.assign(FIGS,{
bsquat:{eq:"",a:STAND+" e:108,62 w:128,58",b:"n:92,70 p:78,108 k:106,100 a:100,130 k2:102,100 a2:96,130 e:114,80 w:134,76"},
sitstand:{eq:CHAIR,a:"n:80,64 p:74,106 k:104,104 a:106,130 k2:100,104 a2:102,130 e:92,84 w:102,76",b:"n:100,38 p:100,78 k:102,104 a:100,130 k2:97,104 a2:94,130 e:104,70 w:112,64"},
kneepush:{eq:MAT,a:"n:56,90 p:93,108 k:130,126 a:160,114 e:56,110 w:56,128",b:"n:56,114 p:93,119 k:130,126 a:160,114 e:74,122 w:56,128"},
lunge:{eq:"",a:"n:100,38 p:100,78 k:120,104 a:122,130 k2:86,106 a2:68,128 e:108,60 w:112,72",b:"n:98,62 p:98,100 k:128,98 a:126,130 k2:84,124 a2:62,130 e:106,82 w:108,92"},
calfraise:{eq:"",a:STAND+" e:98,60 w:98,84",b:"n:100,30 p:100,70 k:102,96 a:100,122 k2:97,96 a2:94,122 e:98,52 w:98,76"},
birddog:{eq:MAT,a:"n:70,86 p:128,88 k:130,116 a:156,126 e:70,108 w:70,128 k2:126,116 a2:152,126",b:"n:70,86 p:128,88 k:130,116 a:156,126 e:48,86 w:28,86 k2:152,90 a2:176,92"},
spress:{eq:"",a:STAND+" e:108,58 w:104,42",b:STAND+" e:106,30 w:102,8",att:{w:"db"}},
dbcurl:{eq:"",a:STAND+" e:100,62 w:102,88",b:STAND+" e:104,62 w:112,42",att:{w:"db"}}
});
const NS="http://www.w3.org/2000/svg";
const P=s=>Object.fromEntries(s.trim().split(/\s+/).map(t=>{const[k,v]=t.split(":");return[k,v.split(",").map(Number)]}));
const mk=(tag,at,parent)=>{const e=document.createElementNS(NS,tag);for(const k in at)e.setAttribute(k,at[k]);parent.append(e);return e};
const pts=(p,ks)=>ks.map(k=>p[k].join(",")).join(" ");
const headAt=p=>{const dx=p.n[0]-p.p[0],dy=p.n[1]-p.p[1],l=Math.hypot(dx,dy)||1;return[p.n[0]+dx/l*11,p.n[1]+dy/l*11]};
function figure(key,label){
 const f=FIGS[key],A=P(f.a),B=P(f.b),svg=document.createElementNS(NS,"svg");
 svg.setAttribute("viewBox","0 0 220 150");svg.setAttribute("class","fig");svg.setAttribute("role","img");svg.setAttribute("aria-label",label);
 const g=mk("g",{transform:"translate(0 "+(f.dy||0)+") rotate("+(f.tilt||0)+" 110 130)"},svg);
 mk("line",{x1:6,y1:135,x2:214,y2:135,class:"gl"},g);g.insertAdjacentHTML("beforeend",f.eq);
 const ghost=!f.walk&&!f.hold;
 if(ghost){mk("path",{class:"gh",d:"M"+pts(A,["p","k","a"]).replace(/ /g," L")+" M"+pts(A,["n","e","w"]).replace(/ /g," L")+" M"+pts(A,["p","n"]).replace(/ /g," L")},g);const h=headAt(A);mk("circle",{class:"ghh",cx:h[0],cy:h[1],r:9},g)}
 const cab=f.cable?mk("line",{class:"cab"},g):null,leg2=A.k2?mk("polyline",{class:"lb"},g):null,arm2=A.e2?mk("polyline",{class:"lb"},g):null,ok=f.line?mk("line",{class:"ok"},g):null;
 const body=mk("polyline",{class:"lm"},g),leg=mk("polyline",{class:"lm"},g),arm=mk("polyline",{class:"lm"},g),head=mk("circle",{class:"hd",r:9},g);
 const at=f.att||{},aw=at.w==="db"?mk("rect",{class:"wt",width:20,height:9,rx:2},g):at.w==="grip"?mk("circle",{class:"wt",r:4.5},g):null;
 const aa=at.a==="sled"?mk("line",{class:"wtl"},g):at.a==="pad"?mk("circle",{class:"wt",r:6},g):null;
 function draw(p){
  if(cab){cab.setAttribute("x1",f.cable[0]);cab.setAttribute("y1",f.cable[1]);cab.setAttribute("x2",p.w[0]);cab.setAttribute("y2",p.w[1])}
  if(leg2)leg2.setAttribute("points",pts(p,["p","k2","a2"]));if(arm2)arm2.setAttribute("points",pts(p,["n","e2","w2"]));
  if(ok){const t=p[f.line];ok.setAttribute("x1",p.n[0]);ok.setAttribute("y1",p.n[1]-8);ok.setAttribute("x2",t[0]);ok.setAttribute("y2",t[1]-8)}
  body.setAttribute("points",pts(p,["p","n"]));leg.setAttribute("points",pts(p,["p","k","a"]));arm.setAttribute("points",pts(p,["n","e","w"]));
  const h=headAt(p);head.setAttribute("cx",h[0]);head.setAttribute("cy",h[1]);
  if(aw&&at.w==="db"){aw.setAttribute("x",p.w[0]-10);aw.setAttribute("y",p.w[1]-4.5)}else if(aw){aw.setAttribute("cx",p.w[0]);aw.setAttribute("cy",p.w[1])}
  if(aa&&at.a==="sled"){aa.setAttribute("x1",p.a[0]-9);aa.setAttribute("y1",p.a[1]-11);aa.setAttribute("x2",p.a[0]+11);aa.setAttribute("y2",p.a[1]+9)}else if(aa){aa.setAttribute("cx",p.a[0]);aa.setAttribute("cy",p.a[1]+5)}}
 const mix=t=>{const o={};for(const k in A){const b=B[k]||A[k];o[k]=[A[k][0]+(b[0]-A[k][0])*t,A[k][1]+(b[1]-A[k][1])*t]}return o};
 draw(REDUCE?B:A);
 figs.push({svg,period:(f.period||3)*1000,upd:t=>draw(mix(t))});
 return{svg,ghost};
}
function loop(ts){if(!REDUCE&&!$("v-gym").hidden)for(const f of figs){const r=f.svg.getBoundingClientRect();if(r.bottom>0&&r.top<innerHeight)f.upd((1-Math.cos(2*Math.PI*ts/f.period))/2)}requestAnimationFrame(loop)}
/* Menus: [time label, food, kcal, protein, pictures, fruit, fruit kcal] ; snack has no fruit */
const MT=["Meal 1 · 12 pm","Meal 2 · 3:30 pm","Meal 3 · 7:15 pm","Snack"];
const FASTMENU={
0:[["Foul with 1 tsp olive oil, lemon and cumin, 1 baladi loaf, tomato and cucumber",470,20,"🥣🍞🥗","Orange",60],["Tuna in water, half a loaf, rocca, 1 tbsp tahini",350,32,"🐟🥗","Guava",70],["Grilled fish 200 g, 1 cup rice, salad with 1 tsp olive oil",660,46,"🐟🍚🥗","Strawberries, 1 cup",50],["Termis (ترمس), 1 cup",120,16,"🫘"]],
1:[["3 taameya, tahini salad, half a loaf",450,14,"🥙🥗","2 mandarins",80],["Lentil soup, 1 bowl, half a loaf, salad",300,15,"🥣🍞","Apple",80],["1 can tuna in water, 1½ cups rice, sautéed vegetables",590,34,"🐟🍚🥕","Orange",60],["Peanuts in shell, 1 small handful (25 g)",145,6,"🥜"]],
2:[["Foul with 1 tbsp tahini, 1 loaf, pickled vegetables",500,21,"🥣🍞","Guava",70],["Grilled shrimp 150 g, green salad, half a loaf",300,32,"🍤🥗","Orange",60],["Koshari, small plate, extra tomato sauce, no fried onions, salad",520,16,"🍝🥗","Strawberries, 1 cup",50],["Termis, 1 cup, and 2 dates",250,17,"🫘🌴"]],
3:[["Hummus 4 tbsp, 1 loaf, tomato, cucumber, pickles",430,14,"🥙🥒","Orange",60],["Lentil soup, 1 bowl, half a loaf",290,15,"🥣🍞","Guava",70],["Vegetable molokhia, 1 cup rice, chickpea salad",560,17,"🥬🍚","2 mandarins",80],["Roasted chickpeas 30 g and peanuts 15 g",205,9,"🥜"]],
4:[["2 taameya, foul 4 tbsp, 1 loaf, salad",520,20,"🥙🥣","Orange",60],["Tuna salad with corn and peppers, half a loaf",330,30,"🐟🌽","Apple",80],["Grilled fish 200 g, baked potato, salad",560,44,"🐟🥔🥗","Half a pomegranate",70],["Popcorn, 3 cups, little oil",120,3,"🍿"]],
5:[["Foul with 1 tsp olive oil, 1 loaf, salad",470,20,"🥣🍞🥗","Guava",70],["Lentil soup, 1 bowl, half a loaf",290,15,"🥣🍞","2 mandarins",80],["Vegetable mahshi, 6 pieces, green salad",480,9,"🫑🥗","Orange",60],["Termis 1 cup and peanuts 15 g",205,20,"🫘🥜"]],
6:[["Taameya sandwich (2 pieces) with salad, foul 3 tbsp",450,16,"🥙🥣","Orange",60],["Tuna in water, half a loaf, rocca, lemon",260,30,"🐟🥗","Strawberries, 1 cup",50],["Sayadeya: fish 200 g, 1 cup brown rice, salad",650,45,"🐟🍚🥗","Guava",70],["Sunflower seeds (لب) in shell, 1 small cup",160,6,"🌻"]]};
const NORMMENU={
0:[["2 boiled eggs, areesh 100 g, 1 loaf, cucumber",470,33,"🥚🧀🍞","Orange",60],["Tuna in water salad, half a loaf",260,30,"🐟🥗","Apple",80],["Grilled chicken breast 200 g, 1 cup rice, salad",640,62,"🍗🍚🥗","Strawberries, 1 cup",50],["Plain yogurt and 1 banana",215,8,"🥣🍌"]],
1:[["Foul 4 tbsp, 2 eggs, half a loaf, salad",440,23,"🥣🥚","Guava",70],["Lentil soup, 1 bowl, half a loaf",290,15,"🥣🍞","2 mandarins",80],["Grilled fish 200 g, baked potato, salad",560,44,"🐟🥔🥗","Orange",60],["Termis 1 cup and 2 dates",250,17,"🫘🌴"]],
2:[["Shakshuka with 2 eggs, 1 loaf",440,18,"🍳🍞","Apple",80],["Areesh 150 g with tomato, half a loaf",260,24,"🧀🍅","Orange",60],["Grilled kofta 150 g, 1 cup rice, salad",650,40,"🍖🍚🥗","Half a pomegranate",70],["Peanuts in shell, 25 g",145,6,"🥜"]],
3:[["2 eggs, foul 3 tbsp, 1 loaf, salad",520,26,"🥚🥣🍞","Orange",60],["Tuna in water with rocca and lemon",200,27,"🐟🥗","Guava",70],["Chicken quarter without skin, molokhia, 1 cup rice",650,42,"🍗🥬🍚","Strawberries, 1 cup",50],["Yogurt with 1 cup strawberries",160,8,"🥣🍓"]],
4:[["Areesh 150 g, 1 loaf, tomato",430,30,"🧀🍞🍅","2 mandarins",80],["Lentil soup, 1 bowl, half a loaf",290,15,"🥣🍞","Apple",80],["Grilled fish 200 g, 1 cup rice, salad",620,46,"🐟🍚🥗","Orange",60],["Popcorn, 3 cups",120,3,"🍿"]],
5:[["Foul with olive oil, 1 egg, 1 loaf",520,24,"🥣🥚🍞","Guava",70],["Tuna salad with corn, half a loaf",330,30,"🐟🌽","Orange",60],["Chicken breast 150 g, sautéed vegetables, baked potato",520,48,"🍗🥕🥔","Half a pomegranate",70],["Termis, 1 cup",120,16,"🫘"]],
6:[["Vegetable omelette (2 eggs), areesh 50 g, half a loaf",380,24,"🍳🧀","Banana",105],["Tuna in water, half a loaf, salad",260,30,"🐟🥗","Apple",80],["Grilled kofta 150 g, salad, 1 loaf, 1 tbsp tahini",710,42,"🍖🥗🍞","Strawberries, 1 cup",50],["15 almonds",105,4,"🌰"]]};
const WINS=[["8-20","12:12","8 am to 8 pm","Easiest. Use it if you feel dizzy or weak."],["10-20","14:10","10 am to 8 pm","A gentle step. Good on church days or busy mornings."],["12-20","16:8","12 pm to 8 pm","Best for you: fits 3 meals, a 4:30 gym session and nothing after 8. It also matches abstaining until noon during the fast.",1],["14-20","18:6","2 pm to 8 pm","Not now. Too hard to fit 3 meals and training."],["","20:4 or one meal","",'Not recommended. Too little protein, and you will lose muscle.']];
const FRUITS=[["🍊","Orange","1 medium",60],["🍊","Mandarins (يوسفي)","2 small",80],["🍐","Guava","1 medium",70],["🍓","Strawberries","1 cup",50],["🍎","Apple","1 medium",80],["🍌","Banana","1 medium",105],["🍎","Pomegranate","half",70],["🌴","Dates","2 large",130]];
const SNACKS=[["🫘","Termis (ترمس)","1 cup",120,16,1],["🥜","Peanuts in shell (سوداني)","1 small handful, 25 g",145,6],["🌻","Sunflower seeds (لب سوري) in shell","1 small cup",160,6],["🎃","Pumpkin seeds (لب أبيض) in shell","1 small cup",160,8],["🫘","Roasted chickpeas (حمص الشام / محمص)","30 g",120,6],["🍿","Popcorn, little oil","3 cups",120,3],["🌰","Almonds","15",105,4],["🥕","Carrot and cucumber sticks","as much as you like",40,1]];

/* Plan maths */
const day=(k=today())=>days[k]||{};
const meals=k=>Object.values(day(k).meals||{}).sort((a,b)=>a.at-b.at);
const sum=(list,f)=>list.reduce((s,m)=>s+(Number(m[f])||0),0);
const bodyOf=k=>{const d=day(k),b={...(d.body||{})};if(d.weight&&!b.weight)b.weight=Number(d.weight);if(d.waist&&!b.waist)b.waist=Number(d.waist);return b};
const series=f=>Object.keys(days).sort().map(k=>[k,Number(bodyOf(k)[f])]).filter(p=>p[1]>0);
const weights=()=>series("weight");
const nowWeight=()=>{const w=weights();return w.length?w[w.length-1][1]:Number(profile.startWeight)||80};
const latest=f=>{const s=series(f);return s.length?s[s.length-1][1]:null};
const H=()=>Number(profile.heightCm)||170;
const ACT={sedentary:1.2,light:1.375,moderate:1.45,active:1.55};
function ageNow(){const b=profile.birth;if(b&&/^\d{4}-\d{2}-\d{2}$/.test(b)){const d=parseISO(b),n=new Date();let a=n.getFullYear()-d.getFullYear();if(n.getMonth()<d.getMonth()||(n.getMonth()===d.getMonth()&&n.getDate()<d.getDate()))a--;return a}return Number(profile.age)||0}
function bmr(){const a=ageNow(),s=profile.sex;if(!s||!a||a<18)return null;return 10*nowWeight()+6.25*H()-5*a+(s==="m"?5:-161)}
function target(){const b=bmr();if(!b)return 1900;const m=Math.round(b*(ACT[profile.activity]||1.4));return Math.max(profile.sex==="m"?1800:1500,Math.round((m-600)/50)*50)}
function maint(){const b=bmr();return b?Math.round(b*(ACT[profile.activity]||1.4)):target()+600}
const PROTEIN=()=>{const g=Number(profile.goal)||Math.round(24.9*(H()/100)**2);return Math.min(140,Math.max(90,Math.round(1.5*g)))};
function macros(){const t=target(),p=PROTEIN(),f=Math.round(t*0.3/9);return{kcal:t,protein:p,fat:f,carbs:Math.max(100,Math.round((t-p*4-f*9)/4)),fiber:profile.sex==="m"?30:25}}
const waterGlasses=()=>Math.round(Math.min(3.5,nowWeight()*0.03)/0.3);
function navy(sex,w,n,hp,h){let bf=null;if(sex==="m"&&w&&n&&w>n)bf=495/(1.0324-0.19077*Math.log10(w-n)+0.15456*Math.log10(h))-450;if(sex==="f"&&w&&n&&hp&&w+hp>n)bf=495/(1.29579-0.35004*Math.log10(w+hp-n)+0.221*Math.log10(h))-450;return bf>2&&bf<70?bf:null}
function addMeal(slot,name,kcal,protein,thumb,extra){const id="m"+Date.now(),m={id,slot,name,kcal:Math.round(kcal),protein:Math.round(protein||0),at:Date.now()};if(extra)for(const k of["carbs","fat","fiber","sugar"])if(Number(extra[k])>0)m[k]=Math.round(extra[k]);if(thumb)m.thumb=thumb;saveDay({meals:{...(day().meals||{}),[id]:m}})}
let stT=0;function status(msg){$("status").textContent=msg;clearTimeout(stT);if(msg)stT=setTimeout(()=>{$("status").textContent=""},6000)}

/* Coptic Orthodox calendar */
const FT={none:{label:"No fast",allowed:"Everything in your plan: meat, chicken, fish, eggs and dairy.",avoid:""},
fish:{label:"Fish allowed",allowed:"Vegetables, legumes, bread, rice, oil, fruit, nuts, fish and seafood.",avoid:"Meat, chicken, eggs, milk, cheese, yogurt and butter."},
vegan:{label:"No fish",allowed:"Vegetables, legumes, bread, rice, oil, fruit and nuts.",avoid:"Meat, chicken, fish, seafood, eggs and dairy."},
strict:{label:"Strict",allowed:"Once the fast ends: simple plant-based food.",avoid:"All animal products, including fish."},
feast:{label:"Feast",allowed:"Everything. Enjoy it with sensible portions.",avoid:""}};
const orthodox=()=>!(profile.orthodox===false||(profile.orthodox==null&&profile.nativity===false));
const EASTER={};
function easter(y){if(EASTER[y])return EASTER[y];const a=y%4,b=y%7,c=y%19,d=(19*c+15)%30,e=(2*a+4*b-d+34)%7,m=Math.floor((d+e+114)/31),day1=(d+e+114)%31+1,g=new Date(y,m-1,day1);g.setDate(g.getDate()+13);return EASTER[y]=iso(g)}
function fastInfo(k){
 if(!orthodox())return{type:"none",name:"No fast"};
 const d=parseISO(k),md=(d.getMonth()+1)*100+d.getDate(),dow=d.getDay(),x=dd(k,easter(d.getFullYear()));
 if(md===107)return{type:"feast",name:"Christmas (Nativity)"};
 if(md===119)return{type:"feast",name:"Epiphany (Theophany)"};
 if(x===0)return{type:"feast",name:"Easter (Resurrection)"};
 if(md===106)return{type:"strict",name:"Paramoun of Christmas"};
 if(md===118)return{type:"strict",name:"Paramoun of Epiphany"};
 if(x===-2)return{type:"strict",name:"Great Friday"};
 if(x>=-6&&x<0)return{type:"vegan",name:"Holy Week"};
 if(x>=-55&&x<0)return{type:"vegan",name:"Great Lent"};
 if(x>=-69&&x<=-67)return{type:"vegan",name:"Fast of Jonah"};
 if(x>0&&x<=49)return{type:"none",name:"Holy Fifty days"};
 let fish=null;if(x>=50&&md<=711)fish="Apostles' Fast";else if(md>=807&&md<=821)fish="St Mary's Fast";else if(md>=1125||md<=106)fish="Nativity Fast";
 if(fish)return dow===3||dow===5?{type:"vegan",name:fish+" (no fish on "+(dow===3?"Wednesday":"Friday")+")"}:{type:"fish",name:fish};
 if(dow===3||dow===5)return{type:"vegan",name:(dow===3?"Wednesday":"Friday")+" fast"};
 return{type:"none",name:"No fast today"}}
function season(k){const f=fastInfo(k),n=f.name;if(f.type==="feast")return n;if(/^Nativity|Paramoun of Christmas/.test(n))return"Nativity Fast";if(/Great Lent|Holy Week|Great Friday/.test(n))return"Great Lent and Holy Week";if(/^(Fast of Jonah|Apostles|St Mary|Paramoun of Epiphany)/.test(n))return n.replace(/ \(.*\)$/,"");return null}
const SINFO={"Nativity Fast":"Plant-based. Fish allowed except Wednesday and Friday. 6 January is a strict day.","Great Lent and Holy Week":"55 days, plant-based, no fish. Great Friday is strict.","Fast of Jonah":"3 days, plant-based, no fish.","Apostles' Fast":"Plant-based. Fish allowed except Wednesday and Friday.","St Mary's Fast":"Plant-based. Fish allowed except Wednesday and Friday.","Paramoun of Epiphany":"Strict, no fish.","Christmas (Nativity)":"Feast day.","Epiphany (Theophany)":"Feast day.","Easter (Resurrection)":"Feast. No Wednesday or Friday fast for the next 50 days."};
const VEGANMENU={
0:[["Foul with 1 tsp olive oil, lemon and cumin, 1 loaf, salad",470,20,"🥣🍞🥗","Orange",60],["Lentil soup, 1 bowl, half a loaf, salad",300,15,"🥣🍞","Guava",70],["Koshari, small plate, extra tomato sauce, no fried onions, salad",520,16,"🍝🥗","Strawberries, 1 cup",50],["Termis, 1 cup, and 2 dates",250,17,"🫘🌴"]],
1:[["Hummus 4 tbsp, 1 loaf, tomato, cucumber, pickles",430,14,"🥙🥒","Orange",60],["Bessara (green fava dip), half a loaf, onion",320,15,"🥣🍞","Apple",80],["Vegetable molokhia, 1 cup rice, chickpea salad",560,17,"🥬🍚","2 mandarins",80],["Peanuts in shell, 25 g",145,6,"🥜"]],
2:[["3 taameya, tahini salad, half a loaf",450,14,"🥙🥗","Guava",70],["Lentil soup, 1 bowl, half a loaf",290,15,"🥣🍞","Orange",60],["Vegetable mahshi, 6 pieces, green salad",480,9,"🫑🥗","Half a pomegranate",70],["Termis, 1 cup",120,16,"🫘"]],
3:FASTMENU[3],
4:[["Foul with 1 tbsp tahini, 1 loaf, salad",500,21,"🥣🍞","Orange",60],["Chickpea and vegetable stew, half a loaf",380,15,"🥘🍞","Apple",80],["Okra (bamia) in tomato sauce, 1 cup rice, salad",480,10,"🍅🍚","Guava",70],["Roasted chickpeas 30 g and peanuts 15 g",205,9,"🥜"]],
5:FASTMENU[5],
6:[["2 taameya, foul 4 tbsp, 1 loaf, salad",520,20,"🥙🥣","2 mandarins",80],["Lentil soup, 1 bowl, half a loaf",290,15,"🥣🍞","Orange",60],["Vegetable moussaka, little oil, 1 cup rice",520,9,"🍆🍚","Strawberries, 1 cup",50],["Sunflower seeds (لب) in shell, 1 small cup",160,6,"🌻"]]};
const STRICTMENU=[["Break the fast: lentil soup, half a loaf, salad",320,15,"🥣🥗","Orange",60],["Foul with 1 tsp oil, 1 loaf, salad",470,20,"🥣🍞","Guava",70],["Hummus 3 tbsp with vegetables",200,7,"🥒🥕"],["Termis, 1 cup",120,16,"🫘"]],STRICTLABELS=["After the fast","Later","Later","Snack"];
function menuFor(k){const f=fastInfo(k),w=parseISO(k).getDay();
 if(f.type==="strict")return{items:STRICTMENU,labels:STRICTLABELS,f,note:"Many people eat nothing until a set hour or until sunset today. Keep it light and skip the gym; an easy walk is enough."};
 if(f.type==="feast")return{items:NORMMENU[w],labels:MT,f,note:"Feast day. Fill half your plate with salad and vegetables, then protein, then a small portion of rice or fatta, and one small dessert. Back on the plan tomorrow, with no making up for it."};
 if(f.type==="fish")return{items:FASTMENU[w],labels:MT,f};
 if(f.type==="vegan")return{items:VEGANMENU[w],labels:MT,f,note:"Plant-based days are lower in protein. Add termis, lentils, foul or chickpeas where you can."};
 return{items:NORMMENU[w],labels:MT,f}}
FOODS.push(["Termis, 1 cup",120,16],["Hummus, 4 tbsp",200,6],["Grilled shrimp, 150 g",150,30],["Peanuts in shell, 25 g",145,6],["Orange",60,1],["Guava",70,3],["Mandarins, 2",80,1],["Strawberries, 1 cup",50,1],["Vegetable mahshi, 6 pieces",400,8],["Popcorn, 3 cups",120,3]);

/* Rendering */
const initials=n=>(n||"").trim().split(/\s+/).filter(Boolean).map(w=>w[0]).slice(0,2).join("").toUpperCase();
function render(){
 document.querySelectorAll(".w").forEach(b=>b.disabled=!ready);
 for(const f of [renderShell,renderToday,renderFood,renderFasting,syncGym,renderCalendar,renderBody,renderResults,renderPhotos,renderProfile,checkOnboard])try{f()}catch(e){console.error(e)}
}
function renderShell(){$("appDate").textContent=fmtD(today(),{weekday:"long",day:"numeric",month:"long"});$("avSmall").textContent=initials(profile.name)||"?"}
function ring(eaten,t){const r=56,c=2*Math.PI*r,p=Math.min(1,eaten/t);return'<svg viewBox="0 0 136 136" class="ring" aria-hidden="true"><circle cx="68" cy="68" r="'+r+'" class="rb"/><circle cx="68" cy="68" r="'+r+'" class="rf'+(eaten>t?" over":"")+'" stroke-dasharray="'+(c*p).toFixed(1)+" "+c.toFixed(1)+'" transform="rotate(-90 68 68)"/></svg>'}
function mealBlock(box,m,label,k){
 const d=el("div",null,"meal"),pic=el("div",m[3],"pic"),t=el("div");pic.setAttribute("aria-hidden","true");
 const kc=m[1]+(m[4]?m[5]:0);t.append(el("div",label+" · "+kc+" cal · "+m[2]+" g protein","t"),el("div",m[0]));
 if(m[4])t.append(el("div","With: "+m[4]+" ("+m[5]+" cal)","fruit"));
 if(k===today()){const b=el("button","Log this","sm");b.disabled=!ready;b.onclick=()=>{addMeal(label.startsWith("Snack")?"Snack":label.split(" · ")[0],m[0]+(m[4]?" + "+m[4]:""),kc,m[2]);status("Logged: "+m[0])};t.append(b)}
 d.append(pic,t);box.append(d)}
function renderToday(){
 const now=new Date(),k=today(),list=meals(k),eaten=sum(list,"kcal"),M=macros(),left=M.kcal-eaten,hr=now.getHours(),nm=(profile.name||"").trim().split(/\s+/)[0];
 $("hello").textContent=(hr<12?"Good morning":hr<18?"Good afternoon":"Good evening")+(nm?", "+nm:"");
 const toGo=profile.engagement?dd(profile.engagement,k):null;
 $("countdown").textContent=toGo>0?toGo+" days to your engagement":toGo===0?"Happy engagement day":"Getting fit for your engagement";
 const q=QUOTES[Math.floor(parseISO(k)/864e5)%QUOTES.length];$("quote").textContent=q[0];$("quoteSrc").textContent=q[1];
 const f=fastInfo(k),hf=$("heroFast");hf.hidden=!orthodox()||f.type==="none";hf.textContent=f.name+" · "+FT[f.type].label;
 $("ring").innerHTML=ring(eaten,M.kcal);$("left").textContent=Math.abs(left).toLocaleString("en-US");$("leftLbl").textContent=left>=0?"cal left":"cal over";
 $("eatenLine").textContent=eaten.toLocaleString("en-US")+" of "+M.kcal.toLocaleString("en-US")+" calories eaten."+(bmr()?"":" Add your birth date and sex in Profile for an exact target.")+" Carbs, fat and fiber count when you add them under Add by hand.";
 const mac=$("macros");mac.replaceChildren();
 [["Protein","protein",M.protein,"p"],["Carbs","carbs",M.carbs,"c"],["Fat","fat",M.fat,"f"],["Fiber","fiber",M.fiber,"fb"]].forEach(([n,key,t,c])=>{const v=Math.round(sum(list,key)),r=el("div"),top=el("div",null,"row sb"),bar=el("div",null,"bar "+c),i=el("i");top.append(el("span",n),el("span",v+" / "+t+" g","num"));i.style.width=Math.min(100,v/t*100)+"%";bar.append(i);r.append(top,bar);mac.append(r)});
 const sid=sched(now),S=sess(sid),done=isDone(k),strict=f.type==="strict";
 $("wkTitle").textContent=strict?"Light day":sid==="R"?"Rest day":"Today: "+S.name;
 $("wkMeta").textContent=strict?"Strict fast day: an easy walk is enough today.":S.focus+" · "+mins(sid)+" min · about "+S.kcal+" calories burned";
 $("wkPill").textContent=done?"Done":sid==="R"?"Rest":"Not yet";$("wkPill").className="pill"+(done?" done":"");
 $("wkCard").classList.toggle("isdone",done);$("wkToggle").textContent=done?"Undo done":"Mark as done";
 const [a,b]=windowHours(),h=hr+now.getMinutes()/60,open=h>=a&&h<b,mn=Math.round(((open?b:a)-h+24)%24*60);
 $("fastTitle").textContent=open?"Eating window is open":"You are fasting";$("winBar").style.width=open?((h-a)/(b-a)*100)+"%":"0%";
 $("fastSub").textContent=(open?"Closes in ":"Eat again in ")+Math.floor(mn/60)+" h "+mn%60+" min · window "+clock(a)+" to "+clock(b)+". Water, black coffee and plain tea are fine any time.";
 const n=list.filter(m=>m.slot!=="Snack").length;
 $("nudge").textContent=strict&&!open?"Strict fast day. Break your fast gently with soup and water.":!open&&h<a?"Your window opens at "+clock(a)+". Water, black coffee or plain tea until then.":!open?"Drink a glass of water and get to bed on time.":n<1&&h<a+3?"Have meal 1 with protein, then log it.":n<2&&h>=15?"Time for meal 2. Log it with a photo or from your menu.":n<3&&h>=18.5?"Have meal 3 before "+clock(b)+", then the window closes.":!done&&sid!=="R"&&!strict?"Your training is waiting. Even half the session counts.":"You are on track. Keep the water coming.";
 const G=waterGlasses(),cups=day().water||0;
 $("cups").replaceChildren(...Array.from({length:G},(_,i)=>{const btn=el("button",String(i+1),i<cups?"on":"");btn.disabled=!ready;btn.setAttribute("aria-label",(i+1)+" glasses");btn.setAttribute("aria-pressed",i<cups);btn.onclick=()=>saveDay({water:cups===i+1?i:i+1});return btn}));
 $("waterNote").textContent=cups+" of "+G+" glasses (300 ml each), about "+(G*0.3).toFixed(1)+" L for your weight.";
 const ml=$("mealList");ml.replaceChildren();
 list.forEach(m=>{const right=el("div");right.style.cssText="flex:none;text-align:right";const x=el("button","Remove","sm");x.disabled=!ready;x.onclick=()=>{const c={...day().meals};delete c[m.id];saveDay({meals:c})};right.append(el("div",m.kcal+" cal","num"),x);row(ml,m.slot,m.name+" · "+m.protein+" g protein"+(m.carbs?" · "+m.carbs+" g carbs":""),right,safeThumb(m.thumb))});
 if(!list.length)row(ml,"Nothing logged yet","Snap a photo or log a meal from your menu.");
 const T=menuFor(k),tm=$("todayMenu");tm.replaceChildren();
 $("todayMenuNote").textContent=(orthodox()&&f.type!=="none"?f.name+". ":"")+(T.note||"");
 T.items.forEach((m,i)=>mealBlock(tm,m,T.labels[i],k));
 const w=nowWeight(),sw=Number(profile.startWeight)||w,hm=H()/100;
 $("snapW").textContent=w+" kg";$("snapL").textContent=(sw-w>=0?"":"+")+Math.abs(sw-w).toFixed(1)+" kg";$("snapB").textContent=(w/hm/hm).toFixed(1);
 renderVerdict(list,M,f);
}
function renderVerdict(list,M,f){
 const hd=$("verdictHead"),bd=$("verdictBody");
 if(!list.length){hd.textContent="Nothing logged yet";bd.textContent="Log a meal and I will tell you if it suits your diet.";return}
 const e=sum(list,"kcal"),p=sum(list,"protein"),T=M.kcal,P=M.protein,rk=Math.max(0,T-e),rp=Math.max(0,P-p),hr=new Date().getHours();
 const dens=e?p/e*100:0,need=P/T*100;let h,adv;
 if(e>T){h="Over today's target";adv="You are "+(e-T)+" cal over. Keep the rest of the day to water, salad and a little protein."}
 else if(dens<need*0.8){h="Okay, but low in protein";adv="Protein is behind your calories. Make the next meal lean protein first, then vegetables, then a small portion of bread or rice."}
 else if(hr<16&&e>T*0.6){h="Good protein, but heavy early";adv="You have used most of the day's calories already. Keep the next meal small."}
 else{h="Good for your diet";adv="Calories and protein are on track."}
 const t=orthodox()?f.type:"none";
 const picks=t==="strict"||t==="vegan"?"Good protein picks: lentils, foul, termis, hummus.":t==="fish"?"Good protein picks: grilled fish, tuna in water, foul, termis.":"Good protein picks: grilled fish or chicken, eggs, tuna in water, termis.";
 hd.textContent=h;
 bd.textContent="Used "+Math.round(e/T*100)+"% of calories and "+Math.round(p/P*100)+"% of protein. Left today: "+rk+" cal and "+rp+" g protein. "+adv+(rk>0&&rp>0?" "+picks:"")+(profile.activity==="sedentary"?" Low-movement day: stay close to your target.":"");
}
let menuDay=null;
function renderFood(){
 const now=today();if(!menuDay||menuDay<now)menuDay=now;
 const pick=$("dayPick");pick.replaceChildren();
 for(let i=0;i<7;i++){const k=addDays(now,i),b=el("button",i?fmtD(k,{weekday:"short"}):"Today");b.setAttribute("aria-pressed",k===menuDay);b.setAttribute("aria-label",fmtD(k,{weekday:"long",day:"numeric",month:"long"}));b.onclick=()=>{menuDay=k;renderFood()};pick.append(b)}
 const M=menuFor(menuDay),box=$("menu");box.replaceChildren();
 $("menuTitle").textContent=fmtD(menuDay,{weekday:"long",day:"numeric",month:"long"});
 const tg=$("menuTag");tg.textContent=orthodox()&&M.f.type!=="none"?FT[M.f.type].label:"Regular";tg.className="tag "+M.f.type;
 $("menuNote").textContent=(orthodox()&&M.f.type!=="none"?M.f.name+". ":"")+(M.note||"");
 M.items.forEach((m,i)=>mealBlock(box,m,M.labels[i],menuDay));
 const tot=M.items.reduce((s,m)=>s+m[1]+(m[4]?m[5]:0),0),pr=M.items.reduce((s,m)=>s+m[2],0);box.append(el("div","Day total: about "+tot.toLocaleString("en-US")+" calories and "+pr+" g protein.","mute"));
 const fr=$("fruits");if(!fr.childElementCount)FRUITS.forEach(([e,n,p,k])=>{const li=row(fr,n,p,el("div",k+" cal","num"));li.prepend(Object.assign(el("div",e,"pic"),{style:"width:44px;height:44px;font-size:22px"}))});
 const sn=$("snacks");if(!sn.childElementCount)SNACKS.forEach(([e,n,p,k,pr2,best])=>{const li=row(sn,n,p+" · "+pr2+" g protein"+(best?" · best pick":""),el("div",k+" cal","num"));li.prepend(Object.assign(el("div",e,"pic"),{style:"width:44px;height:44px;font-size:22px"}))});
 const f=fastInfo(now);$("aiFastHint").textContent=orthodox()&&!["none","feast"].includes(f.type)?"Today is "+f.name+". The analysis also checks that the meal fits the fast.":"";
}
let monthK=null,fcSel=null,fastListKey="";
function renderFasting(){
 const k=today(),f=fastInfo(k),T=FT[f.type],on=orthodox();
 $("orth").checked=on;$("orth").disabled=!ready;
 $("fnName").textContent=on?f.name:"Fasting calendar is off";const tg=$("fnTag");tg.textContent=on?T.label:"Off";tg.className="tag "+(on?f.type:"none");
 $("fnDate").textContent=fmtD(k,{weekday:"long",day:"numeric",month:"long",year:"numeric"});
 $("fnAllow").textContent=on?T.allowed:FT.none.allowed;$("fnAvoid").textContent=on&&T.avoid?T.avoid:"Nothing special today.";
 $("fnNote").textContent=on?(f.type==="strict"?"Many people eat nothing until a set hour or until sunset. Skip the gym today; an easy walk is enough. ":"")+"Follow your priest's guidance where it differs.":"Turn it on to get fasting days, matching menus and meal checks that follow the Coptic calendar.";
 const w=$("wins");if(!w.childElementCount)WINS.forEach(([v,n,h,why,best])=>{const c=el("div",null,"win"+(best?" best":"")),r=el("div",null,"row"),t=el("div");t.append(el("b",n+(h?" · "+h:"")));if(best)t.append(" ",el("span","Recommended","tag vegan"));r.append(t);
  if(v){const b=el("button","Use this","sm");b.dataset.win=v;b.onclick=()=>{saveProfile({win:v});status("Eating window set to "+h+".")};r.append(b)}c.append(r,el("div",why,"mute"));w.append(c)});
 const cur=profile.win&&profile.win!=="auto"?profile.win:"12-20";w.querySelectorAll("button").forEach(b=>{b.disabled=!ready||b.dataset.win===cur;b.textContent=b.dataset.win===cur?"In use":"Use this"});
 if(!monthK)monthK=k.slice(0,7);
 const [yy,mm]=monthK.split("-").map(Number),first=new Date(yy,mm-1,1),dim=new Date(yy,mm,0).getDate(),off=(first.getDay()+1)%7;
 $("monTitle").textContent=first.toLocaleDateString("en-GB",{month:"long",year:"numeric"});
 const g=$("fcGrid");g.replaceChildren();for(let i=0;i<off;i++)g.append(el("div"));
 for(let n=1;n<=dim;n++){const dk=iso(new Date(yy,mm-1,n)),fi=fastInfo(dk),b=el("button",null,"fcell "+fi.type+(dk===k?" now":"")+(dk===fcSel?" sel":""));b.append(el("span",String(n)),el("i"));b.setAttribute("aria-label",fmtD(dk,{weekday:"long",day:"numeric",month:"long"})+": "+fi.name);b.onclick=()=>{fcSel=dk;renderFasting()};g.append(b)}
 const sk=fcSel||k,si=fastInfo(sk);$("fcInfo").textContent=fmtD(sk,{weekday:"long",day:"numeric",month:"long"})+": "+si.name+(si.type!=="none"?" · "+FT[si.type].label+". "+FT[si.type].allowed:"");
 if(fastListKey!==k+on){fastListKey=k+on;renderFastList()}
}
function renderFastList(){const ul=$("fastList");ul.replaceChildren();if(!orthodox()){row(ul,"Fasting calendar is off","Turn it on to see the fasts.");return}
 const k=today(),out=[];let cur=null;
 for(let i=-60;i<=366;i++){const dk=addDays(k,i),s=season(dk);if(!s){cur=null;continue}if(cur&&cur.s===s)cur.end=dk;else{cur={s,start:dk,end:dk};out.push(cur)}}
 out.filter(e=>e.end>=k&&e.start<=addDays(k,365)).forEach(e=>{const now=e.start<=k,left=dd(e.start,k);
  const range=e.start===e.end?fmtD(e.start,{day:"numeric",month:"short",year:"numeric"}):fmtD(e.start,{day:"numeric",month:"short"})+" – "+fmtD(e.end,{day:"numeric",month:"short",year:"numeric"});
  row(ul,e.s,range+". "+(SINFO[e.s]||""),el("span",now?"Now":left===1?"Tomorrow":"In "+left+" days","pill"+(now?" done":"")))});
 const li=el("li",null,"item");li.append(el("div","Every Wednesday and Friday outside these seasons is plant-based with no fish, except in the 50 days after Easter.","mute"));ul.append(li)}

function measureTiles(){
 const w=nowWeight(),h=H(),hm=h/100,bmi=w/hm/hm,sex=profile.sex,waist=latest("waist"),neck=latest("neck"),hip=latest("hip"),T=[],add=(l,v,s,st,p)=>T.push({l,v,s,st,p});
 const c=bmi<18.5?["Underweight","warn"]:bmi<25?["Healthy range","good"]:bmi<30?["Overweight","warn"]:bmi<35?["Obesity class I","bad"]:bmi<40?["Obesity class II","bad"]:["Obesity class III","bad"];
 add("BMI",bmi.toFixed(1),c[0],c[1],"Weight for your height. A rough guide; waist and body fat say more.");
 add("Healthy weight",(18.5*hm*hm).toFixed(0)+"–"+(24.9*hm*hm).toFixed(0)+" kg","for "+h+" cm","info","A long-term range. Losing 5–10% already improves health.");
 const sw=Number(profile.startWeight)||w,lost=sw-w;
 add("Lost so far",(lost<0?"+":"")+Math.abs(lost).toFixed(1)+" kg",(lost/sw*100).toFixed(1)+"% of "+sw+" kg",lost>0?"good":"info","Since "+fmtD(profile.startDate,{day:"numeric",month:"short"})+".");
 const ws=weights(),wk=Math.max(1,dd(ws.length?ws[ws.length-1][0]:today(),profile.startDate))/7,rate=lost/wk;
 add("Weekly pace",rate.toFixed(2)+" kg",rate>1.2?"Very fast":rate>=0.25?"On track":"Building up",rate>1.2?"warn":rate>=0.25?"good":"info","Aim for 0.5–1 kg a week. Faster often means losing muscle.");
 const g=Number(profile.goal);if(g){const togo=w-g,pace=rate>0.3?rate:0.75;add("To your goal",togo>0?togo.toFixed(1)+" kg":"Reached",togo>0?"about "+fmtD(addDays(today(),Math.round(togo/pace*7)),{month:"short",year:"numeric"}):"Well done",togo>0?"info":"good","At "+pace.toFixed(2)+" kg a week.")}
 if(profile.engagement&&profile.engagement>today()){const wks=dd(profile.engagement,today())/7;add("By your engagement","~"+(w-0.75*wks).toFixed(1)+" kg",Math.round(wks)+" weeks away","info","If you keep about 0.75 kg a week.")}
 const bf=navy(sex,waist,neck,hip,h);
 if(bf){const r=sex==="m"?(bf<6?["Essential fat","warn"]:bf<14?["Athletic","good"]:bf<18?["Fit","good"]:bf<25?["Average","warn"]:["High","bad"]):(bf<14?["Essential fat","warn"]:bf<21?["Athletic","good"]:bf<25?["Fit","good"]:bf<32?["Average","warn"]:["High","bad"]);
  add("Body fat",bf.toFixed(1)+"%",r[0],r[1],"US Navy tape method. Usually within 3–4% of a lab test.");add("Fat mass",(w*bf/100).toFixed(1)+" kg","of "+w+" kg","info","The part you want to lose.");add("Lean mass",(w*(1-bf/100)).toFixed(1)+" kg","muscle, bone, water","info","Keep this with strength training and protein.")}
 else add("Body fat","–",!sex?"add sex in Profile":"add waist and neck"+(sex==="f"?" and hips":""),"info","Worked out from tape measurements (US Navy method).");
 if(waist){const r=waist/h;add("Waist to height",r.toFixed(2),r<0.5?"Healthy":r<0.6?"Raised risk":"High risk",r<0.5?"good":r<0.6?"warn":"bad","Keep your waist under half your height.");
  const lim=sex==="m"?[94,102]:[80,88];add("Waist",waist+" cm",waist<=lim[0]?"Low risk":waist<=lim[1]?"Raised risk":"High risk",waist<=lim[0]?"good":waist<=lim[1]?"warn":"bad",sex?"Risk rises above "+lim[0]+" cm and is high above "+lim[1]+" cm.":"Add sex in Profile for the right limits.")}
 else add("Waist","–","add a measurement","info","The best single sign of belly fat.");
 if(waist&&hip){const r=waist/hip,l=sex==="m"?0.9:0.85;add("Waist to hip",r.toFixed(2),r<=l?"Low risk":"Raised risk",r<=l?"good":"warn","Risk line: "+l+".")}
 const b=bmr();add("BMR",b?Math.round(b).toLocaleString("en-US")+" cal":"–",b?"burned at rest":"add age and sex","info","Calories your body uses at complete rest.");
 add("Daily burn",maint().toLocaleString("en-US")+" cal",b?"with your activity":"estimate","info","Rest plus daily movement. Training adds 300–450.");
 const M=macros();add("Calorie target",M.kcal.toLocaleString("en-US")+" cal",(maint()-M.kcal)+" below your burn","info","A steady deficit for 0.5–1 kg a week.");
 add("Protein",M.protein+" g","a day","info","About "+Math.round(M.protein/3)+" g in each of your 3 meals.");
 add("Carbs / fat",M.carbs+" / "+M.fat+" g","a day","info","Fiber goal: "+M.fiber+" g from vegetables, legumes and fruit.");
 add("Water",(waterGlasses()*0.3).toFixed(1)+" L",waterGlasses()+" glasses","info","More on gym days.");
 return T}
function lineChart(pts,unit,label){if(!pts.length)return null;
 const W=330,Ht=140,L=36,R=12,T=10,B=22,t0=+parseISO(pts[0][0]),t1=Math.max(t0+7*864e5,+parseISO(pts[pts.length-1][0])),vs=pts.map(p=>p[1]),lo=Math.floor(Math.min(...vs)-1),hi=Math.ceil(Math.max(...vs)+1);
 const x=k=>L+(parseISO(k)-t0)/(t1-t0)*(W-L-R),y=v=>T+(hi-v)/(hi-lo)*(Ht-T-B);
 let s='<svg class="chart" viewBox="0 0 '+W+" "+Ht+'" role="img" aria-label="'+label+'">';
 axis(lo,hi).forEach(v=>{s+='<line class="gr" x1="'+L+'" x2="'+(W-R)+'" y1="'+y(v).toFixed(1)+'" y2="'+y(v).toFixed(1)+'"/><text x="0" y="'+(y(v)+3).toFixed(1)+'">'+v+unit+"</text>"});
 s+='<text x="'+L+'" y="'+(Ht-5)+'">'+fmtD(pts[0][0],{day:"numeric",month:"short"})+'</text><text x="'+(W-R)+'" y="'+(Ht-5)+'" text-anchor="end">'+fmtD(iso(new Date(t1)),{day:"numeric",month:"short"})+"</text>";
 if(pts.length>1)s+='<polyline class="ac" points="'+pts.map(p=>x(p[0]).toFixed(1)+","+y(p[1]).toFixed(1)).join(" ")+'"/>';
 pts.forEach(p=>{s+='<circle r="4" fill="var(--good)" cx="'+x(p[0]).toFixed(1)+'" cy="'+y(p[1]).toFixed(1)+'"/>'});
 return s+"</svg>"}
function renderBody(){
 const g=$("mgrid");g.replaceChildren();measureTiles().forEach(t=>{const d=el("div",null,"mt "+t.st);d.append(el("div",t.l,"l"),el("b",t.v),el("div",t.s,"s"),el("p",t.p));g.append(d)});
 ["weight","waist","neck","hip","chest","arm","thigh"].forEach(f=>{const v=latest(f),i=$("b-"+f);if(document.activeElement!==i)i.placeholder=v?"last "+v:""});
 const wc=lineChart(series("waist")," cm","Waist over time");if(wc)$("waistChart").innerHTML=wc;else $("waistChart").replaceChildren(el("p","Add your waist to see the trend.","mute"));
 const bfs=[];if(profile.sex){let n=null,hp=null;Object.keys(days).sort().forEach(k=>{const b=bodyOf(k);if(b.neck)n=Number(b.neck);if(b.hip)hp=Number(b.hip);const v=navy(profile.sex,Number(b.waist),n,hp,H());if(b.waist&&v)bfs.push([k,+v.toFixed(1)])})}
 const bc=lineChart(bfs,"%","Body fat over time");if(bc)$("bfChart").innerHTML=bc;else $("bfChart").replaceChildren(el("p",profile.sex?"Add waist, neck"+(profile.sex==="f"?" and hips":"")+" to see your body fat.":"Add your sex in Profile, then waist and neck measurements.","mute"));
 const hl=$("bodyHist");hl.replaceChildren();const ks=Object.keys(days).sort().reverse().filter(k=>Object.keys(bodyOf(k)).length).slice(0,8);
 ks.forEach(k=>{const b=bodyOf(k);row(hl,fmtD(k,{weekday:"short",day:"numeric",month:"short"}),Object.entries(b).map(([f,v])=>f+" "+v+(f==="weight"?" kg":" cm")).join(" · "))});
 if(!ks.length)row(hl,"No measurements yet","Your first one is your starting point.");
}
const KIND={front:"Front",side:"Side",back:"Back"},okImg=s=>typeof s==="string"&&s.startsWith("data:image/jpeg;base64,");
let delArm=null;
function renderPhotos(){
 const list=Object.entries(photos).map(([id,p])=>({id,...p})).filter(p=>okImg(p.img)).sort((a,b)=>a.date===b.date?b.at-a.at:a.date<b.date?1:-1);
 const g=$("gal");g.replaceChildren();if(!list.length)g.append(el("p","No photos yet. Your first one is your starting point.","mute"));
 list.forEach(p=>{const f=el("figure",null,"ph"),i=el("img"),w=bodyOf(p.date).weight;i.src=p.img;i.alt=(KIND[p.kind]||"")+" photo, "+fmtD(p.date,{day:"numeric",month:"short"});
  const d=el("button",delArm===p.id?"Tap again to delete":"Delete","sm");d.disabled=!ready;d.onclick=()=>{if(delArm!==p.id){delArm=p.id;renderPhotos();return}delArm=null;removePhoto(p.id)};
  f.append(i,el("figcaption",fmtD(p.date,{day:"numeric",month:"short",year:"numeric"})+" · "+(KIND[p.kind]||"")+(w?" · "+w+" kg":"")),d);g.append(f)});
 const cmp=$("cmp");cmp.replaceChildren();const kind=["front","side","back"].find(k=>list.filter(p=>p.kind===k).length>1);
 if(!kind){cmp.append(el("p","Add a second photo of the same pose to compare.","mute"));return}
 const ks=list.filter(p=>p.kind===kind),a=ks[ks.length-1],b=ks[0];
 [a,b].forEach((p,j)=>{const f=el("figure",null,"ph"),i=el("img"),w=bodyOf(p.date).weight;i.src=p.img;i.alt=(j?"Latest ":"First ")+kind+" photo";f.append(i,el("figcaption",(j?"Latest · ":"First · ")+fmtD(p.date,{day:"numeric",month:"short"})+(w?" · "+w+" kg":"")));cmp.append(f)});
 const wa=bodyOf(a.date).weight,wb=bodyOf(b.date).weight;if(wa&&wb)cmp.append(el("p",(wb<=wa?"Down ":"Up ")+Math.abs(wb-wa).toFixed(1)+" kg between these photos.","mute"))}
function addPhoto(id,data){photos[id]=data;persistPath("photos/"+id,data).catch(()=>status("The photo did not save. The device may be out of space."));renderPhotos()}
function removePhoto(id){delete photos[id];persistPath("photos/"+id,null).catch(()=>status("The photo was not deleted. Try again."));renderPhotos()}
function renderProfile(){
 const nm=(profile.name||"").trim();$("avatar").textContent=initials(nm)||"?";$("pfName").textContent=nm||"Your profile";
 const u=currentUser(),ls=linkState(),gb=$("googleBtn");gb.hidden=!cloudEnabled();gb.textContent=u?"Unlink from my PC":"Link to my PC";
 $("pairBtn").hidden=!(u&&ls.onPc);$("linkAddrWrap").hidden=ls.served;if(!u)$("pairBox").hidden=true;
 $("pfAcct").textContent=u?"Linked to your PC database ("+ls.address+"). Changes sync on their own.":ls.served?"Saved on this device. Type the code shown on your PC to link this phone.":"Saved on this device only. Link it to your PC to keep a copy in its database and see it on both.";
 for(const [id,key,def] of [["pf-name","name",""],["pf-sex","sex",""],["pf-age","birth",""],["pf-h","heightCm",170],["pf-goal","goal",""],["pf-eng","engagement",""],["pf-act","activity","light"],["pf-win","win","auto"]])if(document.activeElement!==$(id))$(id).value=profile[key]??def;
 $("aboutTxt").textContent="Fit Me Up runs fully on your device and needs no Claude account. Your plan, meals, measurements and photos are stored in this browser. Download a backup from time to time. Link the app to your own PC to keep a second copy in its database.";
}
let obSkipped=false,obFilled=false;
function checkOnboard(){const show=ready&&!(profile.name||"").trim()&&!obSkipped;$("onboard").hidden=!show;if(show&&!obFilled){obFilled=true;$("ob-h").value=profile.heightCm||170;$("ob-w").value=nowWeight();$("ob-orth").checked=orthodox();$("ob-act").value=profile.activity||"light";if(profile.engagement)$("ob-eng").value=profile.engagement;if(profile.goal)$("ob-goal").value=profile.goal;if(profile.sex)$("ob-sex").value=profile.sex;if(profile.birth)$("ob-age").value=profile.birth}
 $("obAcct").textContent="Your plan, meals and photos stay private on this device."}

/* Theme */
function isDark(m){const r=document.documentElement;return m==="dark"||(m!=="light"&&(r.dataset.theme==="dark"||(r.dataset.theme!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches)))}
function getMode(){try{return localStorage.getItem("fitMode")||profile.mode||"system"}catch(e){return profile.mode||"system"}}
function applyMode(m){const r=document.documentElement;if(m==="light"||m==="dark")r.setAttribute("data-mode",m);else r.removeAttribute("data-mode");try{localStorage.setItem("fitMode",m)}catch(e){}
 document.querySelectorAll("#modeSeg button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.m===m));document.querySelector('meta[name="theme-color"]').content=isDark(m)?"#07101e":"#1c3d73"}

/* Navigation */
const VIEWS=["today","food","fasting","gym","progress","profile"],TITLES={today:"Today",food:"Food",fasting:"Fasting",gym:"Gym",progress:"Progress",profile:"Profile"},ALIAS={meals:["food","menu"],log:["food","add"],calendar:["gym","calendar"],me:["progress","burn"],results:["progress","burn"]};
function setSeg(v,s){segs[v]=s;document.querySelectorAll('[data-seg^="'+v+':"]').forEach(e=>e.hidden=e.dataset.seg!==v+":"+s);document.querySelectorAll('.seg[data-view="'+v+'"] button').forEach(b=>b.setAttribute("aria-pressed",b.dataset.s===s))}
function route(){let v=location.hash.slice(1);if(ALIAS[v]){setSeg(...ALIAS[v]);v=ALIAS[v][0]}if(!VIEWS.includes(v))v="today";
 document.querySelectorAll(".view").forEach(e=>e.hidden=e.id!=="v-"+v);document.querySelectorAll("nav a").forEach(a=>a.getAttribute("href")==="#"+v?a.setAttribute("aria-current","page"):a.removeAttribute("aria-current"));
 $("appTitle").textContent=TITLES[v];$("fab").hidden=v!=="today";scrollTo(0,0)}

const sched=d=>({...DEF_SCHED,...(profile.schedule||{})})[d.getDay()];
function windowHours(){const w=profile.win||"auto";if(w!=="auto")return w.split("-").map(Number);return[12,20]}
const clock=h=>((h%12)||12)+(h<12?" am":" pm");
const checks=(k,sid,pl)=>sess(sid,pl).items.filter((_,i)=>(day(k).done||{})[gk(sid,pl)+i]).length;
function isDone(k){const w=day(k).workout;if(w==="done")return true;if(w==="no")return false;return["A","B","C","T"].some(s=>["gym","dumb","home"].some(pl=>checks(k,s,pl)>=Math.ceil(sess(s,pl).items.length/2)))}
const queue={};
function persist(path,data){
 if(data&&typeof data==="object")data._at=Date.now();
 queue[path]=(queue[path]||Promise.resolve()).then(()=>persistPath(path,data)).catch(()=>{$("status").textContent="That change did not save. The device may be out of space."});
 cloudSave(path,data).catch(()=>status("Saved on this device. It will sync when you're back online."))}
function saveDay(patch,k=today()){if(!ready)return;days[k]={...day(k),...patch};persist("days/"+k,days[k]);render()}
function saveProfile(patch){if(!ready)return;profile={...profile,...patch};persist("app/profile",profile);render()}
function row(ul,title,sub,right,img){const li=el("li",null,"item");if(img){const i=el("img",null,"th");i.src=img;i.alt="";li.append(i)}const d=el("div");d.append(el("div",title),el("div",sub,"mute"));li.append(d);if(right)li.append(right);ul.append(li);return li}
const safeThumb=t=>typeof t==="string"&&t.startsWith("data:image/jpeg;base64,")?t:null;
/* Results since 20 Dec */
const TRACK_START="2026-12-20",KG=7700;
function evalDay(k){const sid=sched(parseISO(k)),train=sid!=="R",l=meals(k),eaten=sum(l,"kcal"),done=isDone(k),m=maint(),t=target();
 const exp=m-t+(train?sess(sid).kcal:0),act=l.length?m+(train&&done?sess(sid).kcal:0)-eaten:0;
 let st="worked",why="On target"+(train?" and "+sess(sid).name+" done":"");
 if(k>today())st="ahead";else if(k===today()){st="today";why="In progress"}
 else if(!l.length){st="failed";why="Nothing logged"}else if(eaten>t+150){st="failed";why=(eaten-t)+" cal over target"}else if(train&&!done){st="failed";why=sess(sid).name+" missed"}
 return{k,st,why,exp,act,eaten}}
function axis(y0,y1){const st=[0.25,0.5,1,2,5,10,20,50,100,200,500,1000,2000];const r=y1-y0;const s=st.find(x=>r/x<=5)||5000;const out=[];for(let v=Math.ceil(y0/s)*s;v<=y1+1e-9;v+=s)out.push(+v.toFixed(2));return out}
function renderResults(){
 const N=28,list=[];for(let i=0;i<N;i++){const d=parseISO(TRACK_START);d.setDate(d.getDate()+i);list.push(evalDay(iso(d)))}
 const past=list.filter(x=>x.st==="worked"||x.st==="failed"),tday=list.find(x=>x.st==="today");
 $("tWorked").textContent=past.filter(x=>x.st==="worked").length;$("tFailed").textContent=past.filter(x=>x.st==="failed").length;
 const upto=list.filter(x=>x.k<=today());let ce=0,ca=0;const E=[],A=[];
 list.forEach((x,i)=>{ce+=x.exp;E.push(ce/KG);if(x.k<=today()){ca+=x.act;A.push(ca/KG)}});
 $("tBurn").textContent=(ca/KG).toFixed(2)+" kg";$("tExp").textContent=(upto.reduce((s,x)=>s+x.exp,0)/KG).toFixed(2)+" kg";
 const W=330,H=150,L=34,R=8,T=10,B=24,xs=i=>L+i*(W-L-R)/(N-1),ymax=Math.max(E[N-1],...A,0.5),ymin=Math.min(0,...A),ys=v=>T+(ymax-v)/(ymax-ymin)*(H-T-B);
 const ticks=axis(ymin,ymax),xl=[0,7,14,21,27].map(i=>{const d=parseISO(TRACK_START);d.setDate(d.getDate()+i);return[i,d.toLocaleDateString("en-GB",{day:"numeric",month:"short"})]});
 const grid=ticks.map(v=>'<line class="gr" x1="'+L+'" x2="'+(W-R)+'" y1="'+ys(v).toFixed(1)+'" y2="'+ys(v).toFixed(1)+'"/><text x="0" y="'+(ys(v)+3).toFixed(1)+'">'+v+' kg</text>').join("")+xl.map(([i,t])=>'<text x="'+xs(i).toFixed(1)+'" y="'+(H-6)+'" text-anchor="'+(i===27?"end":i?"middle":"start")+'">'+t+'</text>').join("");
 const line=(arr,c)=>'<polyline class="'+c+'" points="'+arr.map((v,i)=>xs(i).toFixed(1)+","+ys(v).toFixed(1)).join(" ")+'"/>';
 const area=A.length>1?'<polygon class="af" points="'+xs(0).toFixed(1)+","+ys(0).toFixed(1)+" "+A.map((v,i)=>xs(i).toFixed(1)+","+ys(v).toFixed(1)).join(" ")+" "+xs(A.length-1).toFixed(1)+","+ys(0).toFixed(1)+'"/>':"";
 const dot=A.length?'<circle r="4" fill="var(--green)" cx="'+xs(A.length-1).toFixed(1)+'" cy="'+ys(A[A.length-1]).toFixed(1)+'"/>':"";
 $("cumChart").innerHTML='<svg class="chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Estimated fat burned, you versus expected">'+grid+line(E,"ex")+area+(A.length>1?line(A,"ac"):"")+dot+'</svg>';
 const shown=list.filter(x=>x.k<=today()).slice(-14);
 if(!shown.length){$("dayChart").replaceChildren(el("div","Your first day starts on 20 December.","mute"))}
 else{const vals=shown.flatMap(x=>[x.act,x.exp]),mx=Math.max(...vals,800),mn=Math.min(0,...vals),bw=(W-L-R)/14,y=v=>T+(mx-v)/(mx-mn)*(H-T-B);
  let s='<svg class="chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Calories burned beyond what you ate, each day">';
  axis(mn,mx).forEach(v=>{s+='<line class="gr" x1="'+L+'" x2="'+(W-R)+'" y1="'+y(v).toFixed(1)+'" y2="'+y(v).toFixed(1)+'"/><text x="0" y="'+(y(v)+3).toFixed(1)+'">'+v+'</text>'});
  shown.forEach((x,i)=>{const cx=L+i*bw+bw*.15,w=bw*.7,top=Math.min(y(x.act),y(0)),h=Math.abs(y(x.act)-y(0)),col=x.st==="failed"?"var(--red)":x.st==="today"?"var(--saffron)":"var(--green)";
   s+='<rect x="'+cx.toFixed(1)+'" y="'+top.toFixed(1)+'" width="'+w.toFixed(1)+'" height="'+Math.max(h,1.5).toFixed(1)+'" rx="2" fill="'+col+'"/><line x1="'+(cx-2).toFixed(1)+'" x2="'+(cx+w+2).toFixed(1)+'" y1="'+y(x.exp).toFixed(1)+'" y2="'+y(x.exp).toFixed(1)+'" stroke="var(--ink)" stroke-width="2" stroke-dasharray="3 2"/><text x="'+(cx+w/2).toFixed(1)+'" y="'+(H-6)+'" text-anchor="middle">'+parseISO(x.k).getDate()+'</text>'});
  $("dayChart").innerHTML=s+'</svg>'}
 const dl=$("dayList");dl.replaceChildren();
 shown.slice().reverse().slice(0,7).forEach(x=>{const p=el("span",x.st==="worked"?"Worked":x.st==="failed"?"Failed":"Today","pill"+(x.st==="worked"?" done":x.st==="failed"?" missed":""));
  row(dl,parseISO(x.k).toLocaleDateString("en-GB",{weekday:"short",day:"numeric",month:"short"}),x.why+(x.eaten?" · "+x.eaten+" cal eaten":""),p)});
 /* weight vs expected */
 const before=weights().filter(p=>p[0]<=TRACK_START),w0=before.length?before[before.length-1][1]:profile.startWeight,after=weights().filter(p=>p[0]>TRACK_START);
 const days=Math.max(28,...after.map(p=>(parseISO(p[0])-parseISO(TRACK_START))/864e5+1)),expW=dd=>w0-0.75*dd/7;
 const all=[w0,expW(days),...after.map(p=>p[1])],hi=Math.ceil(Math.max(...all)+0.5),lo=Math.floor(Math.min(...all)-0.5),wx=dd=>L+dd/days*(W-L-R),wy=v=>T+(hi-v)/(hi-lo)*(H-T-B);
 let s='<svg class="chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Weight, you versus expected">';
 axis(lo,hi).forEach(v=>{s+='<line class="gr" x1="'+L+'" x2="'+(W-R)+'" y1="'+wy(v).toFixed(1)+'" y2="'+wy(v).toFixed(1)+'"/><text x="0" y="'+(wy(v)+3).toFixed(1)+'">'+v+'</text>'});
 [0,Math.round(days/2),days].forEach(dd=>{const d=parseISO(TRACK_START);d.setDate(d.getDate()+dd);s+='<text x="'+wx(dd).toFixed(1)+'" y="'+(H-6)+'" text-anchor="'+(dd===days?"end":dd?"middle":"start")+'">'+d.toLocaleDateString("en-GB",{day:"numeric",month:"short"})+'</text>'});
 s+='<line class="ex" x1="'+wx(0)+'" y1="'+wy(w0).toFixed(1)+'" x2="'+wx(days).toFixed(1)+'" y2="'+wy(expW(days)).toFixed(1)+'"/>';
 const pts=[[0,w0],...after.map(p=>[(parseISO(p[0])-parseISO(TRACK_START))/864e5,p[1]])];
 if(pts.length>1)s+='<polyline class="ac" points="'+pts.map(p=>wx(p[0]).toFixed(1)+","+wy(p[1]).toFixed(1)).join(" ")+'"/>';
 pts.forEach((p,i)=>{const behind=i>0&&p[1]>expW(p[0])+0.5;s+='<circle r="5" cx="'+wx(p[0]).toFixed(1)+'" cy="'+wy(p[1]).toFixed(1)+'" fill="'+(behind?"var(--red)":i?"var(--green)":"var(--saffron)")+'"/>'});
 $("chart").innerHTML=s+'</svg>';
 const m=$("miles");m.replaceChildren();
 after.slice(-4).reverse().forEach(p=>{const dd=(parseISO(p[0])-parseISO(TRACK_START))/864e5,e=expW(dd),behind=p[1]>e+0.5;row(m,parseISO(p[0]).toLocaleDateString("en-GB",{day:"numeric",month:"short"})+" · "+p[1]+" kg","Expected "+e.toFixed(1)+" kg",el("span",behind?"Behind":"On track","pill"+(behind?" missed":" done")))});
 if(!after.length)row(m,"Start: "+w0+" kg","Weigh in on Saturday morning to see how you compare.");
 const w=nowWeight();[[97,"5% down"],[92,"10% down"],[85,"Big milestone"]].concat(Number(profile.goal)?[[Number(profile.goal),"Your goal"]]:[]).forEach(([g,n])=>row(m,g+" kg · "+n,w<=g?"Reached":(w-g).toFixed(1)+" kg to go"));
}

function buildGym(sid){
 gymSid=sid;figs=[];const S=sess(sid),box=$("exList");box.replaceChildren();
 document.querySelectorAll("#placeTabs button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.p===(profile.place||"gym")));
 document.querySelectorAll("#sesTabs button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.s===sid));
 $("sesName").textContent=S.name+(sid==="R"?"":" · "+S.focus);
 $("sesMeta").textContent=mins(sid)+" min total · about "+S.kcal+" calories · "+S.items.length+" parts"+(sid===sched(new Date())?" · planned for today":"");
 S.items.forEach(([id,dose,note,rest,min],i)=>{
  const E=EX[id],k=gk(sid)+i,card=el("section",null,"card");
  const head=el("div",null,"exhead"),t=el("div"),c=el("input");c.type="checkbox";c.id="c"+k;c.setAttribute("aria-label","Mark "+E.name+" done");
  c.onchange=()=>saveDay({done:{...(day().done||{}),[k]:c.checked}});
  t.append(el("h3",E.name),el("div",E.machine,"mute"));head.append(el("span",String(i+1),"idx"),t,c);card.append(head);
  const fg=figure(E.fig||id,"Drawing of "+E.name);card.append(fg.svg);
  card.append(el("div",fg.ghost?"Dotted green figure: start position. Solid figure: the movement.":"The drawing shows the movement.","figcap"));
  const ch=el("div",null,"chips");E.targets.forEach(x=>ch.append(el("span",x,"chip")));card.append(ch);
  const dl=el("dl",null,"dose");[["Sets × reps",dose],["Rest",rest?rest+" sec":"None"],["Time","~"+min+" min"]].forEach(([a,b])=>{const d=el("div");d.append(el("dt",a),el("dd",b));dl.append(d)});card.append(dl);
  if(note)card.append(el("div",note,"mute"));
  const ol=el("ol",null,"steps");E.steps.forEach(s=>ol.append(el("li",s)));card.append(ol);
  if(E.avoid){const p=el("p",null,"avoid"),b=el("b","Avoid: ");p.append(b,E.avoid);card.append(p)}
  const r=el("div",null,"row");
  if(E.kg){const w=el("input",null,"kg");w.type="number";w.step="0.5";w.inputMode="decimal";w.id="w"+k;w.placeholder="kg";w.setAttribute("aria-label",E.name+" weight in kg");w.onchange=()=>saveDay({kg:{...(day().kg||{}),[k]:w.value}});r.append(w)}
  if(rest){const rb=el("button","Start "+rest+" sec rest");rb.onclick=()=>startRest(rest,E.name);r.append(rb)}
  const v=el("a","Watch a video");v.href="https://www.youtube.com/results?search_query="+encodeURIComponent(E.name+" proper form beginner");v.target="_blank";v.rel="noopener";r.append(v);
  card.append(r);box.append(card)});
 syncGym();
}
function syncGym(){
 if(!gymSid)return;const S=sess(gymSid),done=day().done||{},kg=day().kg||{};let n=0;
 S.items.forEach((_,i)=>{const k=gk(gymSid)+i,c=$("c"+k);if(!c)return;c.checked=!!done[k];c.disabled=!ready;if(done[k])n++;
  const w=$("w"+k);if(w){w.disabled=!ready;if(document.activeElement!==w){w.value=kg[k]||"";const last=Object.keys(days).filter(x=>x<today()).sort().reverse().map(x=>(days[x].kg||{})[k]).find(Boolean);w.placeholder=last?"last "+last+" kg":"kg"}}});
 $("sesBar").style.width=n/S.items.length*100+"%";
 const fin=isDone(today());$("sesProg").textContent=n+" of "+S.items.length+" done"+(fin?" · today's workout is marked done":"");
 $("finishW").textContent=fin?"Workout done":"Finish workout";
 $("startW").textContent=day().started&&!fin?"Restart timer":"Start workout timer";
}

function fmt(s){return Math.floor(s/60)+":"+String(s%60).padStart(2,"0")}
function unlockAudio(){try{audio=audio||new (window.AudioContext||window.webkitAudioContext)();audio.resume()}catch(e){}}
function beep(){try{if(!audio)return;[0,.45].forEach(d=>{const o=audio.createOscillator(),g=audio.createGain();o.frequency.value=880;g.gain.value=.15;o.connect(g).connect(audio.destination);o.start(audio.currentTime+d);o.stop(audio.currentTime+d+.3)})}catch(e){}}
function startRest(sec,label){unlockAudio();restEnd=Date.now()+sec*1000;restLabel=label;tick()}
function tick(){
 const parts=[],now=Date.now(),st=day().started;
 if(restEnd){const left=Math.ceil((restEnd-now)/1000);if(left<=0){restEnd=0;beep();try{navigator.vibrate&&navigator.vibrate(300)}catch(e){}$("status").textContent="Rest is over. Next set!"}else parts.push("Rest "+fmt(left))}
 if(st&&!isDone(today())&&now-st<4*36e5)parts.push("Workout "+fmt(Math.floor((now-st)/1000)));
 $("timer").hidden=!parts.length;$("timerText").textContent=parts.join("   ·   ");$("timerStop").hidden=!restEnd;
}

function dayStatus(k){const sid=sched(parseISO(k));if(k<profile.startDate)return"pre";if(isDone(k))return"done";if(sid==="R")return"rest";if(k===today())return"today";return k>today()?"plan":"missed"}
function renderCalendar(){
 const grid=$("cal");grid.replaceChildren();const start=parseISO(today());start.setDate(start.getDate()-14);while(start.getDay()!==6)start.setDate(start.getDate()-1);
 let planned=0,done=0;
 for(let i=0;i<28;i++){const d=new Date(start);d.setDate(start.getDate()+i);const k=iso(d),st=dayStatus(k),sid=sched(d);
  const b=el("button",null,"cell "+st+(k===today()?" now":""));
  b.append(el("span",String(d.getDate()),"dn"),el("span",sid==="R"?"Rest":sid==="T"?"Track":"Gym "+sid,"ds"),el("span",{done:"Done",missed:"Missed",today:"Today"}[st]||"","dst"));
  b.setAttribute("aria-label",d.toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long"})+", "+sess(sid).name+", "+st);
  b.disabled=!ready||k>today()||st==="pre";b.onclick=()=>saveDay({workout:isDone(k)?"no":"done"},k);
  if(st!=="pre"&&k<=today()&&sid!=="R"){planned++;if(st==="done")done++}
  grid.append(b)}
 $("calSum").textContent=planned?done+" of "+planned+" planned sessions done since you started.":"Your first planned session is coming up.";
 SCHED_ORDER.forEach(d=>{const s=$("sch"+d);if(s&&document.activeElement!==s){s.value=sched(new Date(2026,0,3+(d+1)%7))};if(s)s.disabled=!ready});
}
const SCHED_ORDER=[6,0,1,2,3,4,5],DAYN=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];

/* Setup */
Object.entries(segs).forEach(([v,s])=>setSeg(v,s));
document.querySelectorAll(".seg[data-view] button").forEach(b=>b.onclick=()=>setSeg(b.parentElement.dataset.view,b.dataset.s));
document.addEventListener("click",e=>{const a=e.target.closest("[data-goseg]");if(a){const[v,s]=a.dataset.goseg.split(":");setSeg(v,s)}});
$("quick").append(new Option("Pick a common food",""),...FOODS.map((f,i)=>new Option(f[0]+" · "+f[1]+" cal",i)));
$("quick").onchange=()=>{const f=FOODS[$("quick").value];if($("quick").value!==""&&f){$("fname").value=f[0];$("fkcal").value=f[1];$("fprot").value=f[2]}};
$("add").onclick=()=>{const n=$("fname").value.trim(),k=Number($("fkcal").value);if(!n||!(k>0)){$("fname").focus();status("Enter the food name and its calories.");return}
 addMeal($("mslot").value,n,k,Number($("fprot").value),null,{carbs:$("fcarb").value,fat:$("ffat").value});["fname","fkcal","fprot","fcarb","ffat","quick"].forEach(i=>$(i).value="");status("Added to today.")};
[["A","Workout A"],["B","Workout B"],["C","Workout C"],["T","Track"],["R","Rest day"]].forEach(([s,n])=>{const b=el("button",n);b.dataset.s=s;b.onclick=()=>buildGym(s);$("sesTabs").append(b)});
PLACES.forEach(([p,n])=>{const b=el("button",n);b.dataset.p=p;b.onclick=()=>{saveProfile({place:p});buildGym(gymSid||sched(new Date()));renderToday()};$("placeTabs").append(b)});
["calHead","fcHead"].forEach(id=>["Sat","Sun","Mon","Tue","Wed","Thu","Fri"].forEach(d=>$(id).append(el("div",d,"wd"))));
SCHED_ORDER.forEach(d=>{const li=el("li",null,"item"),lab=el("label",DAYN[d]),s=el("select");s.id="sch"+d;lab.htmlFor=s.id;
 [["A","Gym A"],["B","Gym B"],["C","Gym C"],["T","Track walk"],["R","Rest and walking"]].forEach(([v,n])=>s.append(new Option(n,v)));
 s.onchange=()=>{saveProfile({schedule:{...DEF_SCHED,...(profile.schedule||{}),[d]:s.value}});buildGym(sched(new Date()))};li.append(lab,s);$("sched").append(li)});
$("wkToggle").onclick=()=>saveDay({workout:isDone(today())?"no":"done"});
$("startW").onclick=()=>{unlockAudio();saveDay({started:Date.now(),workout:day().workout==="done"?"done":""})};
$("finishW").onclick=()=>{if(!isDone(today())){saveDay({workout:"done"});status("Workout saved. Well done, that is a promise kept.")}};
$("timerStop").onclick=()=>{restEnd=0;tick()};
$("orth").onchange=()=>saveProfile({orthodox:$("orth").checked});
$("monPrev").onclick=()=>{const[y,m]=monthK.split("-").map(Number);monthK=iso(new Date(y,m-2,1)).slice(0,7);renderFasting()};
$("monNext").onclick=()=>{const[y,m]=monthK.split("-").map(Number);monthK=iso(new Date(y,m,1)).slice(0,7);renderFasting()};
$("saveB").onclick=()=>{const F=["weight","waist","neck","hip","chest","arm","thigh"],v={};let bad=null;
 F.forEach(f=>{const x=$("b-"+f).value.trim();if(x==="")return;const n=Number(x);if(f==="weight"?n>30&&n<300:n>15&&n<250)v[f]=n;else bad=bad||f});
 if(bad){$("b-"+bad).focus();status("Check the "+bad+" number.");return}if(!Object.keys(v).length){status("Enter at least one measurement.");return}
 const k=today(),patch={body:{...(day(k).body||{}),...v}};if(v.weight)patch.weight=v.weight;if(v.waist)patch.waist=v.waist;saveDay(patch);F.forEach(f=>$("b-"+f).value="");status("Measurements saved.")};
$("saveP").onclick=()=>{saveProfile({name:$("pf-name").value.trim(),sex:$("pf-sex").value,birth:$("pf-age").value,heightCm:Number($("pf-h").value)||170,goal:$("pf-goal").value,engagement:$("pf-eng").value,activity:$("pf-act").value,win:$("pf-win").value});
 status(ageNow()&&ageNow()<18?"Under 18: please set food targets with a doctor, not this app.":"Saved. Your daily target is "+target().toLocaleString("en-US")+" calories.")};
$("obSave").onclick=()=>{const nm=$("ob-name").value.trim();if(!nm){$("ob-name").focus();$("obMsg").textContent="Enter your name to continue.";return}
 const w=Number($("ob-w").value);saveProfile({name:nm,sex:$("ob-sex").value,birth:$("ob-age").value,heightCm:Number($("ob-h").value)||170,goal:$("ob-goal").value,engagement:$("ob-eng").value,activity:$("ob-act").value,orthodox:$("ob-orth").checked});
 if(w>30&&w<300&&Math.abs(w-nowWeight())>0.05){const k=today();saveDay({weight:w,body:{...(day(k).body||{}),weight:w}})}status("Welcome, "+nm+". Your plan is ready.")};
$("obLater").onclick=()=>{obSkipped=true;checkOnboard()};
document.querySelectorAll("#modeSeg button").forEach(b=>b.onclick=()=>{applyMode(b.dataset.m);if(ready)saveProfile({mode:b.dataset.m})});
$("modeBtn").onclick=()=>{const m=isDark(getMode())?"light":"dark";applyMode(m);if(ready)saveProfile({mode:m})};
matchMedia("(prefers-color-scheme: dark)").addEventListener("change",()=>applyMode(getMode()));

let previewURL=null;
$("photo").onchange=()=>{const f=$("photo").files[0];if(previewURL)URL.revokeObjectURL(previewURL);previewURL=f?URL.createObjectURL(f):null;$("preview").hidden=!f;$("dropTxt").textContent=f?"Change photo":"Take or choose a photo";if(f)$("preview").src=previewURL};
async function shrink(file,max,q){try{const bm=await createImageBitmap(file),s=Math.min(1,max/Math.max(bm.width,bm.height)),c=document.createElement("canvas");c.width=Math.round(bm.width*s);c.height=Math.round(bm.height*s);c.getContext("2d").drawImage(bm,0,0,c.width,c.height);return c.toDataURL("image/jpeg",q)}catch(e){return null}}
$("pfile").onchange=async()=>{const f=$("pfile").files[0];if(!f)return;if(!ready){$("pmsg").textContent="Wait for your plan to load, then try again.";return}$("pmsg").textContent="Saving photo…";
 const img=await shrink(f,560,0.7);$("pfile").value="";if(!img){$("pmsg").textContent="That photo could not be read. Try a JPEG or PNG.";return}
 addPhoto("p"+Date.now(),{date:today(),kind:$("pkind").value,img,at:Date.now()});$("pmsg").textContent="Photo saved."};
/* Meal check, offline: matches what you type against the food list. Photo recognition on the device comes in phase 3. */
function matchFoods(text){
 const STOP=["with","and","the","little","grilled","boiled","cooked","big","medium","plate","bowl","cup","piece","pieces","few","in","a","of","drained","1"];
 const ALIAS={loaf:"bread",loaves:"bread",breads:"bread",eish:"bread",eggs:"egg",potatoes:"potatoes",potato:"potatoes",fava:"foul",ful:"foul",falafel:"taameya",cheese:"areesh",salads:"salad",dates:"date",bananas:"banana",apples:"apple",lentils:"lentil",chicken:"chicken",fish:"fish",yoghurt:"yogurt",laban:"yogurt",oil:"oil"};
 const NUM={one:1,a:1,an:1,two:2,three:3,four:4,five:5,half:0.5};
 const norm=w=>ALIAS[w]||w;
 const keys=FOODS.map(f=>f[0].toLowerCase().split(",")[0].replace(/\(.*?\)/g,"").split(/\s+/).filter(w=>w&&!STOP.includes(w)).map(norm));
 const out=[];
 text.toLowerCase().split(/,|\+|\band\b|\bwith\b|\n|،| و /).map(s=>s.trim()).filter(Boolean).forEach(part=>{
  const toks=part.replace(/[^a-z0-9.؀-ۿ ]+/g," ").split(/\s+/).filter(Boolean),words=toks.map(norm);
  let best=-1,bs=0;keys.forEach((k,i)=>{if(!k.length)return;const hit=k.filter(w=>words.includes(w)).length;const head=words.includes(k[0])||words.includes(k[k.length-1]);if(!hit||!head&&hit<k.length)return;const s=hit/k.length+(head?0.5:0);if(s>bs){bs=s;best=i}});
  if(best<0)return;
  let q=1;const n=toks.find(w=>NUM[w]!=null||/^\d+(\.\d+)?$/.test(w));if(n)q=NUM[n]??Number(n);
  let i=best;if(q===0.5&&keys[best][0]==="bread"){const h=FOODS.findIndex(f=>/bread, half/i.test(f[0]));if(h>=0){i=h;q=1}}
  const g=part.match(/(\d+)\s*(g|gm|gram|grams)\b/);if(g){const base=FOODS[i][0].match(/(\d+)\s*g\b/);q=base?Number(g[1])/Number(base[1]):1}
  out.push({name:FOODS[i][0],q:Math.round(q*100)/100,kcal:FOODS[i][1]*q,protein:FOODS[i][2]*q})});
 return out.slice(0,10)}
$("estimate").onclick=async()=>{
 const out=$("aiOut"),file=$("photo").files[0],text=$("desc").value.trim(),N=x=>Math.round(Number(x)||0),btn=$("estimate");
 if(!file&&!text){out.textContent="Take a photo of your plate or describe the meal first.";return}
 const rows=[];
 if(file){btn.disabled=true;out.replaceChildren(el("p","Loading the food model on your device…","mute"));
  try{const {recognise}=await import("./ai/food-ai.js");const r=await recognise(file,m=>{out.replaceChildren(el("p",m,"mute"))});
   if(r.notFood&&!text){out.textContent="I couldn't find food in that photo. Try again from above with the whole plate in view, or describe it.";btn.disabled=false;return}
   const top=r.matches[0].score;r.matches.forEach((m,i)=>rows.push({...m,on:i===0||m.score>=Math.max(0.12,top*0.45),q:1,src:"photo"}))}
  catch(e){console.error(e);out.textContent="The food model didn't load on this device. Describe the meal instead.";btn.disabled=false;return}
  btn.disabled=false}
 if(text)matchFoods(text).forEach(x=>{const fast=/egg|chicken|meat|beef|cheese|areesh|yogurt|milk|butter|kofta|liver/i.test(x.name)?"a":/tuna|fish|shrimp|sardine/i.test(x.name)?"f":"v";rows.push({id:"t"+rows.length,name:x.name.split(",")[0],portion:x.name.split(",").slice(1).join(",").trim()||"1 portion",kcal:x.kcal/x.q,protein:x.protein/x.q,carbs:0,fat:0,fast,q:x.q,on:true,src:"text"})});
 if(!rows.length){out.textContent="I couldn't match that. Pick a food under Add by hand instead.";return}
 const f=fastInfo(today()),fastOn=orthodox()&&["vegan","strict","fish"].includes(f.type);
 const head=el("h3"),fastP=el("p",null,"tag block"),list=el("ul");
 const draw=()=>{const on=rows.filter(r=>r.on),kc=on.reduce((s,r)=>s+r.kcal*r.q,0),pr=on.reduce((s,r)=>s+r.protein*r.q,0),cb=on.reduce((s,r)=>s+r.carbs*r.q,0),ft=on.reduce((s,r)=>s+r.fat*r.q,0);
  head.textContent=on.length?"About "+N(kc)+" cal · "+N(pr)+" g protein"+(cb?" · "+N(cb)+" g carbs · "+N(ft)+" g fat":""):"Tick what's on your plate";
  if(fastOn){const bad=on.filter(r=>r.fast==="a"||(r.fast==="f"&&f.type!=="fish"));fastP.hidden=!on.length;fastP.textContent=bad.length?"Does not fit today's fast: "+bad.map(r=>r.name).join(", ")+".":"Fits today's fast ("+f.name+").";fastP.className="tag block "+(bad.length?"strict":"vegan")}else fastP.hidden=true;
  add.disabled=!ready||!on.length};
 rows.forEach(r=>{const li=el("li",null,"item"),cb=el("input"),lab=el("label"),info=el("div"),q=el("select");cb.type="checkbox";cb.checked=r.on;cb.id="fr_"+r.id;cb.style.cssText="width:22px;height:22px;min-height:0;flex:none;accent-color:var(--pri)";lab.htmlFor=cb.id;
  lab.append(el("div",r.name+(r.src==="photo"?" · "+Math.round(r.score*100)+"% match":"")),el("div",r.portion+" · "+N(r.kcal)+" cal","mute"));info.append(lab);
  const me=MEAS[r.id];let gi=null,eq=null;
  if(me){const gr=el("div",null,"row");gr.style.cssText="gap:6px;align-items:center;margin-top:4px";gi=el("input");gi.type="number";gi.inputMode="decimal";gi.min="1";gi.step="5";gi.setAttribute("aria-label","Grams of "+r.name);gi.style.cssText="width:84px;min-height:0;flex:none";eq=el("span",null,"mute");eq.style.fontSize="12px";gr.append(gi,eq);info.append(gr)}
  const sync=()=>{if(gi){gi.value=Math.round(me.g*r.q);const h=household(r.id,me.g*r.q);eq.textContent="g"+(h?" · "+h:"")+(r.w?" · weighed":"")}};
  [[0.5,"½"],[1,"1×"],[1.5,"1½"],[2,"2×"],[3,"3×"]].forEach(([v,t])=>q.append(new Option(t,v)));if(![0.5,1,1.5,2,3].includes(r.q))q.append(new Option(r.q+"×",r.q));q.value=r.q;q.style.cssText="width:auto;min-width:70px;flex:none";q.setAttribute("aria-label","Portions of "+r.name);
  cb.onchange=()=>{r.on=cb.checked;draw()};q.onchange=()=>{r.q=Number(q.value);delete r.w;if(!r.on){r.on=true;cb.checked=true}draw();sync()};
  if(gi)gi.onchange=()=>{const v=Number(gi.value);if(!(v>0)){sync();return}r.q=Math.min(10,Math.max(0.05,v/me.g));r.w=true;const old=q.querySelector("[data-c]");if(old)old.remove();const o=new Option(Math.round(r.q*100)/100+"×",r.q);o.dataset.c="1";q.append(o);q.value=r.q;if(!r.on){r.on=true;cb.checked=true}draw();sync()};
  sync();li.append(cb,info,q);list.append(li)});
 const add=el("button",null,"pri"),label=()=>add.textContent="Add as "+$("slot").value;label();$("slot").onchange=label;
 add.onclick=async()=>{const on=rows.filter(r=>r.on);const th=file?await shrink(file,160,0.6):null;
  addMeal($("slot").value,on.map(r=>{const m=MEAS[r.id];return m?r.name+" "+Math.round(m.g*r.q)+" g"+(r.w?" (weighed)":""):(r.q!==1?r.q+" × ":"")+r.name}).join(", "),N(on.reduce((s,r)=>s+r.kcal*r.q,0)),N(on.reduce((s,r)=>s+r.protein*r.q,0)),th,{carbs:on.reduce((s,r)=>s+r.carbs*r.q,0),fat:on.reduce((s,r)=>s+r.fat*r.q,0)});
  out.replaceChildren(el("p","Added to today.","mute"));$("photo").value="";$("desc").value="";$("preview").hidden=true;$("dropTxt").textContent="Take or choose a photo"};
 const note=el("div",file?"Recognised on your device. It works best with one dish per photo, so photograph each dish separately. Tick everything on the plate and set the portions; the photo can't see oil or hidden fillings. Amounts are typical weights: type your own grams, or weigh the food for exact numbers.":"Matched from the food list. Check the amounts.","mute");
 const rw=el("div",null,"row");rw.style.marginTop="10px";rw.append(add);out.replaceChildren(head,note,list,fastP,rw);draw()};

/* Weekly review, worked out on the device */
$("aiReview").onclick=()=>{const out=$("aiReviewOut"),T=target(),P=PROTEIN(),G=waterGlasses();let logged=0,inT=0,protOK=0,wPlan=0,wDone=0,water=0,n=0;
 for(let i=6;i>=0;i--){const k=addDays(today(),-i);if(k<profile.startDate)continue;n++;const l=meals(k),kc=sum(l,"kcal");if(l.length){logged++;if(Math.abs(kc-T)<=150||kc<T)inT++;if(sum(l,"protein")>=P*0.85)protOK++}
  const sid=sched(parseISO(k));if(sid!=="R"&&fastInfo(k).type!=="strict"){wPlan++;if(isDone(k))wDone++}water+=Math.min(1,(day(k).water||0)/G)}
 if(!n){out.textContent="Your first week starts today. Come back in a few days.";return}
 const good=[],fix=[];
 if(logged>=n-1)good.push("You logged food on "+logged+" of "+n+" days. That habit is the base of everything.");else fix.push("Log every meal, even the heavy ones. You logged "+logged+" of "+n+" days.");
 if(logged&&inT>=logged*0.7)good.push("You stayed within your "+T.toLocaleString("en-US")+" calories on "+inT+" days.");else if(logged)fix.push("You went over your calories on "+(logged-inT)+" days. Cut bread to 1 loaf per meal and measure oil with a spoon.");
 if(wPlan&&wDone>=wPlan)good.push("Every planned workout done: "+wDone+" of "+wPlan+".");else if(wPlan)fix.push("Workouts: "+wDone+" of "+wPlan+" done. Even half a session counts.");
 if(logged&&protOK<logged*0.6)fix.push("Protein was low on most days. Add tuna, eggs, termis, lentils or areesh to every meal (aim "+P+" g).");
 if(water/n<0.7)fix.push("Drink more water: aim for "+G+" glasses a day.");
 out.textContent=["- Went well: "+(good[0]||"You started, and that is the hardest part."),"- Fix first: "+(fix[0]||"Nothing big. Keep the same routine next week."),"- Next week: "+(fix[1]||"Prepare tomorrow's lunch the night before so you never eat out of hunger."),"- "+QUOTES[(n+logged)%QUOTES.length][0]].join("\n")};

let cloudStarted=false;
$("googleBtn").onclick=async()=>{if(currentUser()){await signOut();status("Unlinked. Your data stays on this device.");renderProfile();return}$("linkBox").hidden=!$("linkBox").hidden};
$("linkGo").onclick=async()=>{const b=$("linkGo");b.disabled=true;try{await linkWithCode({base:$("linkAddr").value,code:$("linkCode").value});$("linkBox").hidden=true;$("linkCode").value="";status("Linked. Your data now syncs.")}catch(e){status(e&&e.message||"Could not link.")}b.disabled=false;renderProfile()};
$("pairBtn").onclick=async()=>{try{const p=await startPairing(),c=p.code.slice(0,3)+" "+p.code.slice(3),box=$("pairBox");box.hidden=false;box.style.whiteSpace="pre-line";box.textContent="Code "+c+" (works once, valid "+Math.round(p.expiresInSeconds/60)+" minutes)\nOn your phone, on the same Wi-Fi, open:\n"+((p.urls||[]).join("\n")||"(no home network address found)")+"\nThen go to Profile, tap Link to my PC and type the code."}catch(e){status(e&&e.message||"Could not make a code.")}};
async function boot(){
 try{
  keepData();
  const d=await loadAll();
  if(d.profile)profile={...BASE,...d.profile};days=d.days||{};photos=d.photos||{};
  ready=true;status("");applyMode(getMode());buildGym(sched(new Date()));render();
  if(cloudEnabled()&&!cloudStarted){cloudStarted=true;
   onRemote((path,d)=>{const at=x=>(x&&x._at)||0;
    if(path==="app/profile"){if(at(d)>at(profile)){profile={...BASE,...d};persistPath(path,profile)}}
    else{const k=path.slice(5),cur=days[k];if(at(d)>at(cur)){const meals={...(d.meals||{})};for(const id in meals){const lt=cur&&cur.meals&&cur.meals[id]&&cur.meals[id].thumb;if(lt)meals[id]={...meals[id],thumb:lt}}days[k]={...d,meals};persistPath(path,days[k])}}
    render()});
   onUser(()=>renderProfile());
   initCloud(()=>({profile,days})).catch(e=>console.error(e))}
 }catch(e){console.error(e);status("Could not open the storage on this device. Check that private browsing is off.")}
}
$("exportBtn").onclick=async()=>{const data=await exportAll(),blob=new Blob([JSON.stringify(data)],{type:"application/json"}),a=el("a");a.href=URL.createObjectURL(blob);a.download="fit-me-up-backup-"+today()+".json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);status("Backup downloaded.")};
$("importFile").onchange=async()=>{const f=$("importFile").files[0];if(!f)return;try{const d=JSON.parse(await f.text());if(d.app!=="fit-me-up")throw 0;await importAll(d);$("importFile").value="";status("Backup restored.");boot()}catch(e){status("That file is not a Fit Me Up backup.")}};
applyMode(getMode());addEventListener("hashchange",route);route();buildGym(sched(new Date()));render();boot();
setInterval(()=>{try{renderToday();renderShell()}catch(e){}},60000);setInterval(tick,1000);requestAnimationFrame(loop);
