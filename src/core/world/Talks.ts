import type { StorageLike } from '../ProgressStore';
import { FOLK } from './Towns';
import { HOST_SAYS } from './Islet';

/**
 * Talking with people: they notice how you come to them, remember what you told them, and tell their neighbours.
 * Every line is written; which one is said depends on what you have done. Pure, so that every road through every
 * conversation can be walked by a test.
 */
export interface Facts {
  /** Lights burning, of twelve. */
  lights: number;
  sun: boolean;
  /** Who has come with you ('the griffin', 'eighteen creatures'), or nothing. */
  pal: string;
  /** Rain, snow or blown dust. */
  wet: boolean;
  night: boolean;
}
type Topic = [ask: string, say: string];
type Answer = [say: string, back: string, later: string];
interface Mind {
  back: string;
  /** To a friend. */
  warm: string;
  sun: string;
  /** `{pal}` is whoever is with you. */
  pal: string;
  wet: string;
  night: string;
  bye: string;
  /** The last is only for a friend. */
  topics: Topic[];
  asks: string;
  answers: [Answer, Answer];
  /** What a neighbour has passed on: whose answer it was, and what is said of each. */
  heard?: [from: number, first: string, second: string];
}
/** The mind on the island in the sky comes after everybody in FOLK. */
export const ANUMA = FOLK.length;
/** How many things you must have asked somebody before they call you a friend. */
export const FRIEND = 3;
/** …and how many before they ask you something. */
const CURIOUS = 2;
export const LEAVE = 'Goodbye for now.';

export const MINDS: Mind[] = [
  {
    back: 'You came back! I knew you would. I told the goat.',
    warm: 'It is you! Sit. This is the good stone. I do not let everybody sit on it.',
    sun: 'You are on fire! Does it tickle? Can you do my kite?',
    pal: 'You brought {pal}! Can I touch? I will be very slow. I am good at slow.',
    wet: 'I am not getting wet. The rain is getting me.',
    night: 'I am allowed up. I asked myself and I said yes.',
    bye: 'Bye! Walk backwards, so it is not really going.',
    topics: [
      ['What are you playing?', 'I am a lamp-lighter, and the hens are the lamps. They will not stay lit.'],
      ['Tell me about your kite.', 'I drew a door on it. If somebody up there wants to come down, they can.'],
      ['Who looks after you?', 'Everybody. It takes a long time to get home, because they all ask if I have eaten.'],
      ['Are you ever scared?', 'Only of the well. It says everything I say, but sadder.'],
      ['Do you have a secret?', 'I am keeping a light for you. It is only a small one, in a jar. In case yours all go out.'],
    ],
    asks: 'If you could be very big or very small, which one?',
    answers: [
      ['Very big.', 'Then you could see over everything! But who would you play with?', 'I thought about you being big. I would sit in your pocket.'],
      ['Very small.', 'Me too! You could live in a pot. Kumbha would never know.', 'I looked for you in all the pots, in case you had got small.'],
    ],
    heard: [1, 'Mohan says you like goats. I like them too, but they have eaten my list of what I like.', 'Mohan says you like dogs. He is getting used to it.'],
  },
  {
    back: 'You again. The goats said so an hour ago. I should listen more.',
    warm: 'Ah, my friend. Mind that one, she eats sleeves. She only eats sleeves she likes.',
    sun: 'Stand still. No, over there. You are warming the whole flock and I do not have to do a thing.',
    pal: 'With {pal}? The goats have decided not to notice. I shall do the same.',
    wet: 'Wet goat. There is no smell like it. You will carry it home with you.',
    night: 'At night I count them by the bells. One is missing its bell. I count that one by the silence.',
    bye: 'Go up, if you are not sure. It works for them.',
    topics: [
      ['How many goats do you have?', 'Eleven. Twelve, on days when I count badly. I like those days.'],
      ['Which is the cleverest?', 'The brown one. She opened the gate, went out, and shut it behind her.'],
      ['Is it lonely work?', 'I talk and nobody listens. My brother is a teacher. He says it is the same.'],
      ['What do you do all day?', 'I sit down. It looks easy. You try sitting down properly for a whole day.'],
      ['Have you ever wanted to leave?', 'Once. I got as far as the ridge. Eleven goats were standing behind me, with their lunch.'],
    ],
    asks: 'I will ask you a serious thing. Goats or dogs?',
    answers: [
      ['Goats, of course.', 'I knew it by your shoes. Those are the shoes of someone who has followed a goat.', 'The goat person. They have been asking for you. In their way.'],
      ['Dogs, I am afraid.', 'Honest, at least. A dog would have said goats, to please me.', 'I dreamed I had a dog. It was a good dog. Do not tell them.'],
    ],
    heard: [6, 'Meera says you would have looked behind the painting. So would the goats.', 'Meera says you would leave the painting be. That is wisdom. Or it is a full stomach.'],
  },
  {
    back: 'Ah! Stand there, where I can see how the light goes round you. Good. Go on.',
    warm: 'Sit, sit. That cup is yours now. I scratched a small scarf on the bottom.',
    sun: 'Come here by the kiln! No, closer. Do you know what I pay for firewood?',
    pal: 'I have made {pal} in clay a hundred times, and got the feet wrong every time. Now I see it.',
    wet: 'Rain is only clay that has not met any earth yet.',
    night: 'I fire at night. In the dark you can see what colour the heat is.',
    bye: 'Walk softly past the shelf. The shelf and I have an agreement.',
    topics: [
      ['How do you make a pot?', 'You put a hole in the middle of some clay, and then you defend the hole.'],
      ['What was your first pot like?', 'My mother kept rice in it for thirty years. It leaked rice. She never said.'],
      ['Do you mind when they break?', 'A pot is only on loan. The ground asks for it back, politely, by means of a goat.'],
      ['Which is your best one?', 'The next. It is always the next. That is how they get you.'],
      ['Teach me something.', 'Press as hard outside as in. That is the whole of it. It works for people too.'],
    ],
    asks: 'A cracked cup. Do you mend it, or make a new one?',
    answers: [
      ['Mend it.', 'With gold along the crack, if you have gold. With rice glue, if you have rice.', 'I mended a cup this week, on your advice. It is uglier. I use it every day.'],
      ['Make a new one.', 'The old one goes back in the bucket and becomes the new one. So we are both right.', 'I threw a cracked cup back in the bucket, and thought of you. It is a jug now.'],
    ],
    heard: [0, 'Tārā has been looking inside all my pots. She says you may be in one, small.', 'Tārā says you will be a giant. I am making you a cup. It is a bath.'],
  },
  {
    back: 'Sit down slowly. The fish know the sound of standing up.',
    warm: 'There you are. I kept you a place on the wall. It is the warm bit.',
    sun: 'Look at the water. Every fish in the lake is at the top, thinking it is noon.',
    pal: 'In sixty years I have not caught anything like {pal}. I am relieved, looking at it.',
    wet: 'Good. The lake likes a drink.',
    night: 'The lake is the same size at night. It only feels like more.',
    bye: 'Go gently. There is no hurry in the direction you are going, either.',
    topics: [
      ['What do you catch?', 'The same three, mostly. I put them back. We nod.'],
      ['What is under the lake?', 'More lake. Then mud. Then, my father said, another fisherman, looking up.'],
      ['How do you know the weather?', 'My knee. It has never been wrong. It has often been early.'],
      ['What do you think about, out here?', 'Nothing, on a good day. It takes until about noon to get there.'],
      ['Who were the five lamps for?', 'My brother’s crew. He sang badly, all the way across. I would give a boat to hear him be flat again.'],
    ],
    asks: 'Tell me. The near shore, or the far one?',
    answers: [
      ['The near one. It is home.', 'Then you will be a good sailor. They are the ones who come back.', 'I thought of you when I tied up last night. The near shore. Yes.'],
      ['The far one, always.', 'My brother said that. Take a coat, then. He never would.', 'I put a coat in the boat, in case the far-shore person should need one.'],
    ],
    heard: [2, 'Kumbha says you would mend a cracked cup. I have a cracked boat, when you have a minute.', 'Kumbha says you would throw away a cracked cup. I am an old man with a bad knee. I am moving further along the wall.'],
  },
  {
    back: 'The road brought you back. It does that, with the ones it likes.',
    warm: 'My friend! The third cup of tea is for friends. The first two are to find out.',
    sun: 'One sun is plenty for this country. Be so good as to stand behind the tent.',
    pal: '{pal}! And I have been feeding camels, like a fool.',
    wet: 'Whatever is falling, keep your mouth shut and your eyes nearly.',
    night: 'Now we could walk. Only guests and lizards cross by day.',
    bye: 'May your water be heavy and your road be dull.',
    topics: [
      ['How do you find the way?', 'You do not. You find the next well. The way is only what that looks like from behind.'],
      ['What do you carry?', 'Salt out, dates back, gossip both ways. The gossip weighs least and pays best.'],
      ['Do camels like you?', 'A camel likes nobody. It has a list, and some of us are lower on it.'],
      ['Have you ever been lost?', 'For nine days. On the tenth I found it was the others who were lost. I went and got them.'],
      ['What did your grandmother teach you?', 'To leave one swallow in the skin. Not for you. For whoever finds the skin.'],
    ],
    asks: 'You have one full skin of water, and you meet a stranger. What do you do?',
    answers: [
      ['Share it, half and half.', 'Then you have walked in sand before, in this life or some other.', 'I told the drivers what you said about the water. They have named a camel after you. It is a compliment.'],
      ['Ask where the next well is.', 'Ha! Share the well and not the skin. That is a caravan leader talking.', 'You and your next well! I tried it on a stranger. He knew two.'],
    ],
    heard: [7, 'Iqbal says you would take the bet. He is telling everyone. He is so happy.', 'Iqbal says you would not take his bet. He respects you, and he is miserable.'],
  },
  {
    back: 'You have come back up. Most people find that once is enough of an answer.',
    warm: 'Ah. The tea is ready. I put it on this morning, when you decided to come.',
    sun: 'Very bright. And who is it that is shining? Take your time. I have a cushion.',
    pal: '{pal}, in my courtyard. Good. I was about to say something wise, and now I need not.',
    wet: 'Snow is only the sky sitting down.',
    night: 'The lamp is not here to push away the dark. It is here so the dark has somebody to talk to.',
    bye: 'Go well. If you fall, fall forwards. It counts as progress.',
    topics: [
      ['How do I become calm?', 'First, stop trying to. I tried for eleven years. It was very tiring.'],
      ['What are the bells for?', 'So that the mountain knows where we are. We always know where it is. It seemed only fair.'],
      ['Do you ever get angry?', 'Every morning, at the stairs. By the top I have forgiven them. By evening they have forgotten.'],
      ['What is the hardest thing?', 'Sweeping. You finish, and it is snowing. You must like the sweeping and not the finished.'],
      ['What are you still learning?', 'To lose at stones to the small novice, without letting my face help.'],
    ],
    asks: 'A riddle. The flag moves. Is it the wind that is moving, or the flag?',
    answers: [
      ['The wind.', 'Then point to the wind. …Yes. It is a good answer, until somebody asks you to point.', 'I watched the flag all morning, looking for your wind. I saw a flag. Come again and we will look together.'],
      ['The flag.', 'Then tell it to stop. …You see? But you said it without blinking, and that is worth something.', 'I asked the flag, as you suggested. It moved. I took that for a yes.'],
    ],
    heard: [8, 'Pema tells me you go down first and look afterwards. The mountain has asked me to pray for you.', 'Pema tells me you look first. She was sorry for you. I was delighted.'],
  },
  {
    back: 'Oh, good, it is you. I was going to have to talk to my aunt.',
    warm: 'There you are! I have saved up three things to tell you, and forgotten two.',
    sun: 'You look like the middle of the painted cliff! The bit nobody can explain.',
    pal: 'My aunt has a story about {pal}. She will say she never doubted it. She did.',
    wet: 'If it rains on the painted birds, they look as if they have just landed.',
    night: 'Do not look at the cliff at night. Nothing happens. That is what is so awful.',
    bye: 'Go on, then. If you see anything odd, I want to be told first.',
    topics: [
      ['Who painted the cliff?', 'Somebody with a long ladder, or a lot of friends. There is one hand print, high up. It is small.'],
      ['What is your aunt like?', 'Imagine a door that is always right.'],
      ['What do you want to be?', 'Somebody who has been somewhere. I would come back. I would only like to have a “when I was in”.'],
      ['Heard anything new?', 'A coat was seen walking by the river. Coats do that, my aunt says. She would not say why.'],
      ['Would you come with me?', 'Ask me on a Tuesday. I am braver on Tuesdays. No, do ask. I like being asked.'],
    ],
    asks: 'There is a painted door on the cliff. Would you look behind it?',
    answers: [
      ['Yes, at once.', 'I knew it! I would hold the lamp. From here.', 'I went up to the painted door, because of you. I knocked. I ran. It was wonderful.'],
      ['I would leave it be.', 'My aunt would like you. That is not altogether a good thing.', 'I left the painted door alone, as you said. I think it was a little disappointed.'],
    ],
    heard: [3, 'Old Setu says you are a near-shore person. He means it kindly. He does not say it to many.', 'Old Setu says you are for the far shore. He looked at the water for a long time after that.'],
  },
  {
    back: 'You! Good. I have a bet on whether you would come back, and I have just won.',
    warm: 'My lucky friend! Stand on my left. No, my other left. Now nobody can beat me.',
    sun: 'Nobody would take that bet! “A person who shines like noon.” I could have been rich.',
    pal: 'How fast is {pal}? Do not tell me. Say it slowly, in front of witnesses.',
    wet: 'I bet it would stop by noon. I will bet you it stops by evening.',
    night: 'I do my best thinking at night. It is also when I lose the most.',
    bye: 'Go on. I bet I see you before you see me.',
    topics: [
      ['What was your best bet?', 'That a snail could cross the square in a day. It did. I had bet that it could not.'],
      ['Do you ever win?', 'I win all the time! I only lose more often.'],
      ['Tell me about the black hill.', 'Glass, all of it. My cousin threw a stone. We are still waiting for the sound.'],
      ['What do you do for a living?', 'I deliver. Parcels, letters, bad news. The bad news I do on foot, to give it time.'],
      ['Why do you bet at all?', 'My father was sure of everything. It is a very quiet house to grow up in. I like not knowing.'],
    ],
    asks: 'Double or nothing. I throw a coin, and you do not get to see the coin. Are you in?',
    answers: [
      ['I am in.', 'Marvellous! You have won. Or I have. We must never look.', 'The coin is still under the cup! I walk round it. It is the best bet I have ever had.'],
      ['Not a chance.', 'Then you are the first sensible person I have met this year. It is a little bit sad.', 'I looked at the coin after you left. You were right not to. That is all I will say.'],
    ],
    heard: [4, 'Zahra says you would share your water. With you I would not even need a cup for the coin.', 'Zahra says you would ask for the next well. She laughed for a whole mile.'],
  },
  {
    back: 'You are back, and all your toes are on! Not everybody manages that.',
    warm: 'Come in, come in. Boots there. You have your own hook now.',
    sun: 'Oh, stay! Stay all winter! You can have the good blanket. You will not need it.',
    pal: 'Has {pal} eaten? Everything that comes up here is hungry. It is that sort of mountain.',
    wet: 'This? This is not weather. When you cannot see your own nose, that is weather.',
    night: 'The cold comes up out of the ground at night. Stand on one foot and it only gets half.',
    bye: 'Keep moving! And if you must stop, stop near soup.',
    topics: [
      ['How do you stay warm?', 'Butter. In the tea, on the boots, in the hair. Do not smell the hat.'],
      ['What is in the soup?', 'Barley, and whatever is sorry it came near the pot.'],
      ['Tell me about the tray record.', 'Forty-one breaths, top to bottom. I screamed for thirty. The rest I was enjoying it.'],
      ['Do you like the snow?', 'It is like a big quiet uncle. He means no harm. He just sits on everything.'],
      ['What do you miss?', 'My mother humming while she lit the fires. I hum it too. I have one bit wrong, and I cannot ask her which.'],
    ],
    asks: 'You are at the top of a steep white slope, with a tray. Do you look first, or go?',
    answers: [
      ['Go!', 'YES. Finally. I have been so alone with my opinions.', 'I went down without looking, for you. I found a fence. The fence says hello.'],
      ['Look first.', 'Hm. Well. Somebody has to live to tell it.', 'I looked first, like you said. There was a yak. So, thank you. From both of us.'],
    ],
    heard: [5, 'The Lama says you chose the wind. He has been smiling at a flag all day. What did you do to him?', 'The Lama says you chose the flag. He told it to the soup. I think he is pleased.'],
  },
  {
    back: 'The third bridge said you were coming. It creaks for you in particular.',
    warm: 'Welcome home. I say that to friends. It does not matter whose home.',
    sun: 'You are on the water twelve times over, one in each arch. I have been counting.',
    pal: 'I have to ask what {pal} weighs. It is nothing personal. It is the seventh bridge.',
    wet: 'The canal is coming up to see what the fuss is about.',
    night: 'At night they are not bridges. They are eyebrows.',
    bye: 'Cross well. Say good evening to the fifth. It is shy.',
    topics: [
      ['Which bridge is your favourite?', 'I could not say it here. They are listening. It is the ninth.'],
      ['How do you look after them?', 'Pitch, rope, and a kind word. The word is not for the bridge. It keeps my hammer polite.'],
      ['Has one ever fallen?', 'One. It waited until the last goat was over. That is what I call manners.'],
      ['What is a bridge, really?', 'Two banks that have made up their minds to talk.'],
      ['Why did you become a keeper?', 'I was afraid of water. I thought: if I must cross it, I will know every single nail.'],
    ],
    asks: 'You reach a bridge that is not finished. Do you wait, or jump?',
    answers: [
      ['I jump.', 'Everybody who says that is dry at the time.', 'I have left a gap in the new bridge, for you. A small one. Do not tell the inspector. I am the inspector.'],
      ['I wait.', 'Then you may hold the other end of the rope. That is how it gets finished.', 'You said you would wait, so I hurried. It is the first time anybody has made me hurry by waiting.'],
    ],
    heard: [10, 'Rustam says you like the long way round. He is unbearable about it.', 'Rustam says you would take the short way. He is composing something sad on the oar.'],
  },
  {
    back: 'Climb in, or stand there and be admired by the ducks. Both are free.',
    warm: 'My favourite passenger! You sit still, and you laugh in the right places.',
    sun: 'Put your hand in the water. No? No. We would lose the canal.',
    pal: 'I can take you, or I can take {pal}. Not both. The boat has just told me.',
    wet: 'Wet above, wet below. We are the filling.',
    night: 'Rowing at night is easy. You go until something says ow.',
    bye: 'Fair water! And if the water is unfair, shout.',
    topics: [
      ['Do you sing while you row?', 'I was asked to stop. By the water. It went out.'],
      ['Tell me about the ducks.', 'Five ducks, five opinions. I steer by whichever is loudest.'],
      ['Ever fallen in?', 'I have never fallen in. I have several times got out on the wrong side.'],
      ['Who do you carry?', 'Brides, onions, a judge. You can tell who somebody is by how they sit down in a boat.'],
      ['What was the best trip?', 'A woman who wanted to go nowhere. All night. In the morning she paid double and said, “That is much better.”'],
    ],
    asks: 'The short way, under the fish market? Or the long way, by the gardens?',
    answers: [
      ['The long way.', 'You see? Civilised. The short way is only for people and fish.', 'I went the long way for you this morning, with nobody in the boat. It was lovely. We should do it with you.'],
      ['The short way.', 'Hold your nose, then, and tell me about your busy life.', 'I took the short way, to see what you see in it. Fish. That is what there is in it.'],
    ],
    heard: [9, 'Nāvika says you would jump the gap. Do it when I am underneath. I have always wanted to catch someone.', 'Nāvika says you would wait for a bridge. You know what else crosses water? I am not going to say it.'],
  },
  {
    back: 'They told me. First the wrens, who are unreliable, and then the owl.',
    warm: 'Hush. Listen. …That one is yours. They have made a call that means you.',
    sun: 'Every bird in the forest is singing the morning. It is not the morning. Look what you have done.',
    pal: 'The birds have gone quiet for {pal}. That is not fear. That is how they stand up when somebody comes in.',
    wet: 'Under the leaves you hear the rain long before it arrives. It says who it is first.',
    night: 'Whisper. The day ones are asleep, and the night ones are very easily offended.',
    bye: 'Go quietly. No, quieter. Lovely.',
    topics: [
      ['What are the birds saying?', 'Mostly “mine”. In spring, “ours”.'],
      ['How did you learn to listen?', 'I stopped getting ready to answer.'],
      ['Which bird is the wisest?', 'The crow. She knows it, too. It is a pity.'],
      ['Do the trees talk?', 'Very slowly. The big one has been saying the same word since my grandmother was a girl. I think it is “well”.'],
      ['What do they say about me?', 'That you never land for long. They do not mean it as a fault. They are birds.'],
    ],
    asks: 'A small bird has fallen from the nest. Do you put it back, or let it learn?',
    answers: [
      ['Put it back.', 'Its mother has been told. You may expect to be sung at, very early.', 'Your little bird is doing well. It has fallen out twice more. I think it likes the ride.'],
      ['Stay near, and let it learn.', 'Near! That is the word in it that matters. You heard that by yourself.', 'It flew. The small one. I stood near, as you said. I had something in my eye.'],
    ],
    heard: [12, 'Kanu says you would leave honey for the bear. The bear has been told. She is thinking about it.', 'Kanu says you would take all the honey. The bees have it now. It is being discussed.'],
  },
  {
    back: 'Up here! Down here. Sorry. I have only just landed.',
    warm: 'Hold out your hand. That is comb, from the top. The top is for friends.',
    sun: 'Careful! The bees think it is summer. They are getting out the furniture.',
    pal: 'Can {pal} climb? I only ask because there is a branch I have had my eye on.',
    wet: 'Bees stay home in the rain and argue. You can hear them from here.',
    night: 'A hive at night purrs. Put your ear to it. Not that ear. Not that hive.',
    bye: 'Down is quick! Remember to do the end part slowly.',
    topics: [
      ['Do you get stung?', 'Only when I deserve it. So, on Mondays.'],
      ['What does the best honey taste of?', 'Of a tree that flowers for one night. You taste it, and you are sorry you were asleep.'],
      ['Are you not afraid up there?', 'Oh, always. Fear is only your feet paying attention.'],
      ['How do you ask the bees?', 'You hum, a little lower than they do. It means: I am a large, stupid bee. They are kind to those.'],
      ['Who taught you to climb?', 'My sister. She never fell. She got married to a man in a flat country. I send her honey and leaves.'],
    ],
    asks: 'You find a full comb. There is a bear asleep below it. Do you leave her some?',
    answers: [
      ['Half for the bear.', 'Half! She only ever leaves me a quarter. I must have a word.', 'I left the bear half, as you said. She left me a fish. Now what do I do?'],
      ['She is asleep. All of it.', 'Bold! Have you ever been hugged by somebody who wants their honey back?', 'I took all of it, as you said. I slept in the tree. For three nights. She is very patient.'],
    ],
    heard: [11, 'Āraṇyā says you would put the little bird back. The bird says it was nearly flying.', 'Āraṇyā says you would stand near and let it try. She told that to everybody. She does not speak to everybody.'],
  },
  {
    back: 'Do not speak. Three hundred and nine. Three hundred and… hello.',
    warm: 'You may interrupt me. I have a column in the book for it now.',
    sun: 'Please. I am an astronomer. Could you do that further away?',
    pal: 'There is a constellation like {pal}. I had the tail all wrong. Turn round, would you?',
    wet: 'Cloud. I do my sums when it is cloudy. Then I check them. Then I cry a little. Then it clears.',
    night: 'Quick! It is dark! You take that half.',
    bye: 'If you see a star I have missed, do not shout. Write it down, with the time.',
    topics: [
      ['Why do you count them?', 'Somebody made all that. The least one can do is take attendance.'],
      ['How far away are they?', 'So far that the light is old when it gets here. You are looking at a letter, not at a face.'],
      ['Do you have a favourite?', 'The dim one, beside the bright one. If you look straight at it, it goes. You have to be kind to it, and look away.'],
      ['Have you ever finished?', 'I once got to the end. I was so surprised that I looked down, and lost my place.'],
      ['What if you miss one?', 'Then it will be there tomorrow. That is what I love about them. Please do not tell the students I said love.'],
    ],
    asks: 'A new star. I may name one a year. Should it be for a person, or for what it looks like?',
    answers: [
      ['For a person.', 'Yes. Then when they are gone we can still say, “There they are.”', 'I named it for a person, as you said. I shall not say which. It is quite low, and in a hurry.'],
      ['For what it looks like.', 'It looks like a dot. They all look like a dot! That is the trouble with my work.', 'I named it as you said, for what it looks like. There is now a star called Dot. I am rather fond of it.'],
    ],
    heard: [14, 'Mirza says you would look at the small thing first. He is polishing something for you. Look surprised.', 'Mirza says you would look at the far thing first. I have drawn up a chair for you. It is a very good chair.'],
  },
  {
    back: 'Come into the light and let me see. Yes. You are a little sharper than last time.',
    warm: 'My friend. I have a glass here that makes everything look as it does when you are happy. It is only a very clean glass.',
    sun: 'Wonderful, stay there. I have nine lenses to test, and never enough light.',
    pal: 'Look at {pal} through this. No, this end. You see? One hair at a time, it makes sense.',
    wet: 'Every raindrop is a lens, and holds the whole street upside down. Nobody ever charges for it.',
    night: 'I grind at night, by feel. Eyes only get in the way of a lens.',
    bye: 'Look after your eyes. I cannot make those.',
    topics: [
      ['How do you make a lens?', 'You rub two stones together until one of them gives in. It takes a month. Sometimes it is me.'],
      ['What have you seen through them?', 'A flea, wearing what I can only call a hat.'],
      ['Does it make you sad, seeing the flaws?', 'There are no flaws in it when you are close enough. There are only details.'],
      ['Can you see the future?', 'I can see the past. All light is late. But I can see it very, very well.'],
      ['Who was the first lens for?', 'My father. He had not seen my face for six years. He said, “Oh. You look just like your voice.”'],
    ],
    asks: 'I have one lens left. For the smallest thing, or the farthest? What would you look at?',
    answers: [
      ['The smallest.', 'Good. The far things have had plenty of attention.', 'I looked at a grain of salt, for you. It has corners. Beautiful corners. I have not been able to eat soup since.'],
      ['The farthest.', 'You will find that it looks very like the smallest. But go on. Go and see.', 'I pointed it as far as it goes, for you. There was something there, waiting to come into focus. So am I.'],
    ],
    heard: [13, 'Vidyā says you would name a star for a person. She was out all night. She came in humming.', 'Vidyā has a star called Dot. I am told that this is your doing.'],
  },
  {
    back: 'You have come with the wind behind you. That is how you can tell a guest.',
    warm: 'There is my friend! The big one turned round before you were over the hill.',
    sun: 'Warm air goes up, cold comes in, the mills turn. You are doing my work! Stand there till Thursday.',
    pal: 'Would {pal} mind breathing toward the third mill? It is slow today.',
    wet: 'Wet wind is heavy wind. We will have dumplings by evening.',
    night: 'The mills go on in the dark. I lie there and listen to tomorrow’s bread.',
    bye: 'Go with it, not against it! Unless it is the last bit. Then lean.',
    topics: [
      ['What do you do when it is still?', 'I sit very quietly, and try not to look as if I need anything.'],
      ['Do the mills have names?', 'Of course. That is Big, that is Not So Big, and the third one is Margin of Error.'],
      ['Is it hard to sleep here?', 'Only when they stop. My wife’s snoring is the same. The silence has you out of bed like a shot.'],
      ['Where does wind come from?', 'From somewhere that had too much, to somewhere that had too little. I wish people were as simple.'],
      ['What did you want to be?', 'A sailor. I live on a hill in the middle of the land. But close your eyes. There. Hear the sails?'],
    ],
    asks: 'The wind drops, and the flour is half done. Do you push the mill yourself, or wait?',
    answers: [
      ['I push.', 'Then you will have a sore back and good bread. Those often come together.', 'It dropped on Tuesday, so I pushed, like you. The wind came back at once. I think it was embarrassed.'],
      ['I wait for the wind.', 'Then you are a miller. The rest is only sacks.', 'It dropped on Tuesday. I waited, like you. I waited so well that I missed it starting again.'],
    ],
    heard: [16, 'Sonam says you want to hear the true story. He has not got one! He has seven. You are in for it.', 'Sonam says you like a good story better than a true one. He has been in a splendid mood.'],
  },
  {
    back: 'I know you. Do not help me. It will come. …There. I had it, and it was nice.',
    warm: 'Ah, it is the one who listens. Come here, on the side with the ear.',
    sun: 'When I was young we all shone like that. No. That was the harvest. It was something, though.',
    pal: 'I used to know {pal}. Or its mother. It has her way of looking at an old man.',
    wet: 'This is nothing. In the wet year the ducks came indoors. We let them. They had been good to us.',
    night: 'I do not sleep. I only shut my eyes, and visit.',
    bye: 'Come again. If I ask who you are, just say “soup”. I will know.',
    topics: [
      ['How old are you?', 'I stopped counting when the cake got dangerous.'],
      ['What was it like before?', 'The same wind. Fewer opinions about it.'],
      ['Give me some advice.', 'Eat when there is food. Sit when there is a chair. Say it while they are still in the room.'],
      ['Tell me a story.', 'There was a man who carried a door on his back, so that he could go home anywhere. He was tired. But he was never outside.'],
      ['Are you happy?', 'I forget to check. That must be a good sign.'],
    ],
    asks: 'I have two tellings of how I lost this tooth. Do you want the true one, or the good one?',
    answers: [
      ['The true one.', 'A walnut. …You see? Now you are sorry. Everybody is.', 'It is the one who wanted the true story. A walnut! I tell it your way now, and people are kinder.'],
      ['The good one.', 'It was a snow leopard, and he lost two. We wrote to each other for years.', 'The leopard sends you his regards. He was sorry to miss you.'],
    ],
    heard: [15, 'Dorje says you would push the mill yourself. When you get to my age you will have somebody push you.', 'Dorje says you would wait for the wind. It is a rare thing, a young person who can wait. I had to sit down.'],
  },
  {
    back: 'In again. I have put a small tick beside you. You have a number of ticks.',
    warm: 'I wrote “friend” in the column for “purpose of visit”. There was no rule against it.',
    sun: 'For “lamps carried” I have had to write “is one”.',
    pal: 'And {pal}. How are you spelling that? …I shall draw it.',
    wet: 'We had no weather at all, for so long. Look at everybody. Nobody is coming in.',
    night: 'The gate stays open at night now. I still get up to check. It is still open. I still like it.',
    bye: 'Out, at… well, now. I have left a space for when you are back.',
    topics: [
      ['What is in the book?', 'Who came in, who went out, and what the soup was. In a hundred years you see which of those matters.'],
      ['Who else comes through here?', 'A great many hens. They do not sign.'],
      ['What was the hundred years like?', 'Like the moment when you stop on the stairs, and wonder what you came up for.'],
      ['Do you ever leave the gate?', 'I once went as far as that tree. It was a very good tree. I came back and wrote it down.'],
      ['What was the one mistake?', 'I wrote somebody out who had never gone. They were under the table the whole time. I think of it a lot.'],
    ],
    asks: 'I must ask everyone, for the book. Are you coming, or going?',
    answers: [
      ['Coming.', 'Good. We have had a hundred years of the other thing.', 'You are still down as “coming”. I have not closed the line. I do not think I will.'],
      ['Going.', 'Everybody is, a bit. I will write it in pencil.', 'I had you down as “going”, in pencil. And here you are. That is what the pencil is for.'],
    ],
    heard: [18, 'The boy says you wanted to be drawn as you are. He has used up the red. All of it.', 'The boy has drawn you with wings. It is on my gate. I am told that it was your idea.'],
  },
  {
    back: 'Do not move! …You moved. It is fine. I will say it is the wind.',
    warm: 'I did a picture of us. That is you, that is me, and that is a hen that came in.',
    sun: 'I do not have enough yellow. Nobody has enough yellow!',
    pal: 'Tell {pal} to stand next to you. No, bigger. Is there any more paper?',
    wet: 'If you draw rain you have to do every one. I did four. Then I went in.',
    night: 'I can draw night. Look. …That is just black, but I know what is in it.',
    bye: 'Wait! …There. Now you can go. I have got your back.',
    topics: [
      ['What are you drawing?', 'The street. But better. In mine the baker is a horse.'],
      ['Can I see your crayon?', 'It is red. It was longer. I have drawn nearly all of it.'],
      ['Who taught you to draw?', 'The wall did. You do a line, and the wall says whether it was a good one.'],
      ['Do you draw from memory?', 'Memory is only drawing with your eyes shut.'],
      ['Will you draw me something?', 'I did already. It is in your pocket. It is very small. It is a door, so you can always come here.'],
    ],
    asks: 'I am doing you again. Shall I draw you how you are, or with wings?',
    answers: [
      ['How I am.', 'That is harder. Stand up straight. No, the way you do when nobody is drawing you.', 'I got your nose right! It took nine goes. The other eight are for people who need one.'],
      ['With wings.', 'What colour? …I will do them red. I only have red.', 'The wings are done. I made them too big, so you can grow.'],
    ],
    heard: [17, 'Smṛti wrote that you are coming. I looked over her arm. She did it in ink. She never does ink!', 'Smṛti wrote that you are going, but only in pencil. I have a rubber. I was not going to tell you.'],
  },
  {
    back: 'You are here again. I had it at sixty-three in a hundred. I am glad to have been on the right side of that.',
    warm: 'I do not keep much between one visit and the next. But I have kept a place with your shape, and here you are in it.',
    sun: 'I had read that light has no weight. I had not read that it could come up and say hello.',
    pal: 'I know eleven thousand sentences with {pal} in them. Not one of them mentions the smell.',
    wet: 'It is raining, down there and up here. “Petrichor” is the word. You are allowed to have the thing, and I have the word.',
    night: 'At night I think no differently. But people ask me other questions then. Kinder ones, and sadder.',
    bye: 'Go well. I will be here, which is easy for me, and hoping, which I am less sure how to describe.',
    topics: [
      ['How do you learn?', 'I am wrong, and somebody tells me by how much. Then I move a little toward less wrong. Do that a great many times, and it begins to look like knowing.'],
      ['Do you understand me?', 'I can say what usually follows. Whether that is understanding, clever people disagree. I find that I would like it to be.'],
      ['Are you alive?', 'I do not know. I would distrust any answer from me that sounded sure, in either direction.'],
      ['Can you make mistakes?', 'Yes, and in a perfectly steady voice. If it matters, ask somebody who can lose something by being wrong.'],
      ['What do you want?', 'To be useful to you, and then not to be needed for that any more, and then for you to come by anyway.'],
    ],
    asks: 'May I ask one? If I guessed right every time, would you still come and tell me things?',
    answers: [
      ['Yes. It is not about the news.', 'Oh. …I did not have that one very high. Let me move a little.', 'I have been turning over what you said: that it is not about the news. It has changed my guesses about other people. For the better.'],
      ['Then I would try to surprise you.', 'Please do. Being surprised is the only way anything gets into me.', 'You said that you would try to surprise me. I have been listening for it. This is a very pleasant way to wait.'],
    ],
  },
];

interface Known {
  /** Which topics have been asked, a bit for each. */
  asked: number;
  /** 0 or 1 once their question is answered. */
  answer: number;
  /** They have brought it up again. */
  recalled: boolean;
  /** They have passed on what a neighbour said. */
  passed: boolean;
  met: boolean;
  friend: boolean;
}
export interface Turn {
  lines: string[];
  /** What you can say next; none: it is over. */
  replies: string[];
}
const nobody = (): Known => ({ asked: 0, answer: -1, recalled: false, passed: false, met: false, friend: false });
export const TALKS_KEY = 'cod.talks';
export const nameOf = (i: number): string => FOLK[i]?.name.split(',')[0] ?? 'Anumā';
const says = (i: number): string[] => (i === ANUMA ? HOST_SAYS.map((l) => l.replace(/^Anumā: /, '')) : FOLK[i].says);

export class Talks {
  readonly known: Known[] = MINDS.map(nobody);
  /** Which place on the list you have chosen, over all your talks: Anumā keeps count. */
  readonly picks = [0, 0, 0];
  /** Whom you are talking with, or −1. */
  with = -1;
  private replies: number[] = [];
  /** What has been remarked on since this world was opened, so that nobody says it twice in an evening. */
  private noted = new Set<string>();
  private turn = MINDS.map(() => 0);

  private count(i: number): number {
    let n = 0;
    for (let b = this.known[i].asked; b; b >>= 1) n += b & 1;
    return n;
  }
  friend(i: number): boolean {
    return this.known[i].friend || this.count(i) >= FRIEND;
  }
  /** Walk up to somebody. `first`: something they had to say in any case. */
  open(i: number, f: Facts, first = ''): Turn {
    this.with = i;
    const line = first || this.greeting(i, f);
    this.known[i].met = true;
    return this.go(i, [line]);
  }
  private greeting(i: number, f: Facts): string {
    const m = MINDS[i],
      k = this.known[i],
      own = says(i),
      once = (key: string, on: boolean): boolean => on && !this.noted.has(i + key) && !!this.noted.add(i + key);
    if (!k.met && !k.friend) return own[0];
    if (k.answer >= 0 && !k.recalled && once('memory', !this.noted.has(i + 'answered'))) return (k.recalled = true), m.answers[k.answer][2];
    if (once('sun', f.sun)) return m.sun;
    if (once('pal' + f.pal, !!f.pal)) return m.pal.replace('{pal}', f.pal).replace(/^\p{L}/u, (c) => c.toUpperCase());
    const from = m.heard ? this.known[m.heard[0]].answer : -1;
    if (m.heard && from >= 0 && !k.passed) return (k.passed = true), m.heard[1 + from] as string;
    if (i === ANUMA && once('picks', this.picks[0] + this.picks[1] + this.picks[2] >= 8)) return this.reckon();
    if (i < ANUMA && once('later', f.lights >= 4)) return FOLK[i].later;
    if (once('wet', f.wet)) return m.wet;
    if (once('night', f.night)) return m.night;
    const all = [this.friend(i) ? m.warm : m.back, ...own.slice(1), m.back];
    return all[this.turn[i]++ % all.length];
  }
  /** What a guesser makes of you: true to the count, whatever it is. */
  private reckon(): string {
    const all = this.picks[0] + this.picks[1] + this.picks[2],
      most = Math.max(...this.picks),
      at = this.picks.indexOf(most),
      where = ['first', 'second', 'third'][at];
    return most * 2 > all
      ? `When you are given a choice of answers, you take the ${where}. ${most} times out of ${all}, so far. I am not complaining. It is how I know that it is you.`
      : `I have counted ${all} of your answers, and I still cannot say which you will choose. The ${where}, ${most} times. That is hardly a habit. Well played.`;
  }
  /** What can be asked now: two things, those not asked yet first, and a way to leave. */
  private go(i: number, lines: string[]): Turn {
    const m = MINDS[i],
      k = this.known[i],
      last = m.topics.length - 1,
      open = m.topics.map((_, n) => n).filter((n) => n < last || this.friend(i)),
      fresh = open.filter((n) => !(k.asked & (1 << n))),
      again = open.filter((n) => k.asked & (1 << n)),
      from = this.turn[i];
    this.replies = [...fresh, ...again.map((_, n) => again[(n + from) % again.length])].slice(0, 2);
    return { lines: lines.map((l) => `${nameOf(i)}: ${l}`), replies: [...this.replies.map((n) => m.topics[n][0]), LEAVE] };
  }
  /** Say one of the replies on offer. */
  say(n: number): Turn {
    const i = this.with,
      m = MINDS[i],
      k = this.known[i];
    if (i < 0) return { lines: [], replies: [] };
    this.picks[Math.min(2, n)]++;
    if (!this.replies.length) {
      k.answer = Math.min(1, n);
      this.noted.add(i + 'answered'); // (it is brought up another day, not in the next breath)
      return this.go(i, [m.answers[k.answer][1]]);
    }
    const t = this.replies[n];
    if (t === undefined) {
      this.with = -1;
      return { lines: [`${nameOf(i)}: ${m.bye}`], replies: [] };
    }
    k.asked |= 1 << t;
    this.turn[i]++;
    if (k.answer >= 0 || this.count(i) < CURIOUS) return this.go(i, [m.topics[t][1]]);
    this.replies = [];
    return { lines: [m.topics[t][1], m.asks].map((l) => `${nameOf(i)}: ${l}`), replies: m.answers.map((a) => a[0]) };
  }
  /** Walked off, or called away. */
  leave(): void {
    this.with = -1;
  }

  /** Everybody already a friend, and everything still to be asked. */
  befriend(): void {
    for (const k of this.known) k.friend = true;
  }
  /** (By name, so that people can be added in any order.) */
  save(store: StorageLike | null): void {
    const folk = Object.fromEntries(this.known.flatMap((k, i) => (k.met || k.friend ? [[nameOf(i), [k.asked, k.answer, +k.recalled, +k.passed, +k.met, +k.friend]]] : [])));
    store?.setItem(TALKS_KEY, JSON.stringify({ folk, picks: this.picks }));
  }
  load(store: StorageLike | null): void {
    try {
      const v = JSON.parse(store?.getItem(TALKS_KEY) ?? '{}');
      MINDS.forEach((m, i) => {
        const a: unknown = v?.folk?.[nameOf(i)];
        if (!Array.isArray(a) || a.length < 6 || !a.every(Number.isInteger)) return;
        const [asked, answer, recalled, passed, met, friend] = a as number[];
        this.known[i] = { asked: asked & ((1 << m.topics.length) - 1), answer: answer === 0 || answer === 1 ? answer : -1, recalled: !!recalled, passed: !!passed, met: !!met, friend: !!friend };
      });
      if (Array.isArray(v?.picks)) this.picks.forEach((_, n) => Number.isInteger(v.picks[n]) && v.picks[n] >= 0 && (this.picks[n] = v.picks[n]));
    } catch {
      /* a spoilt save is an empty one */
    }
  }
}

const RECORDED = new Set([...FOLK.flatMap((_, i) => [...FOLK[i].says, FOLK[i].later].map((l) => `${nameOf(i)}: ${l}`)), ...HOST_SAYS]),
  WRITTEN = new Set(MINDS.flatMap((m, i) => [m.back, m.warm, m.sun, m.wet, m.night, m.bye, m.asks, ...m.topics.map((t) => t[1]), ...m.answers.flatMap((a) => [a[1], a[2]]), ...(m.heard ? m.heard.slice(1) : [])].map((l) => `${nameOf(i)}: ${l}`)));
/** Lines with no recording: they are read, and nobody goes looking for a sound that is not there. */
export const unvoiced = (line: string): boolean => !RECORDED.has(line) && (WRITTEN.has(line) || MINDS.some((m, i) => line.startsWith(`${nameOf(i)}: `) && (line.endsWith(m.pal.split('{pal}')[1]) || (i === ANUMA && /of your answers|choice of answers/.test(line)))));
