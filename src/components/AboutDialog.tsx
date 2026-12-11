import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  HOW_TO_SECTION_ID,
  PUNCHLINE_STAGE,
  RECIPE_CARD_SECTION_ID,
  pickJumpTarget,
  stageForJumpTarget,
  type AboutJumpId,
} from '@/lib/aboutPost';

const EXPAND_LABELS = [
  'Keep reading',
  'Keep reading',
  'Keep scrolling',
  'Still more',
  'Keep going',
  'Had enough?',
] as const;

const TOC: { id: AboutJumpId; label: string }[] = [
  { id: 'before-we-get-started', label: 'Introduction' },
  { id: 'intro-to-intro', label: 'Introduction to the Introduction' },
  { id: 'tuscany', label: 'Tuscany' },
  { id: 'fall', label: 'Fall' },
  { id: 'more-fall', label: 'More Fall' },
  { id: 'pan', label: 'A Pan' },
];

const focusable =
  'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none';

interface AboutDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AboutDialog({ open, onOpenChange }: AboutDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 overflow-hidden bg-[#faf6f1] p-0 sm:max-w-2xl">
        <AboutPost />
      </DialogContent>
    </Dialog>
  );
}

function AboutPost() {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const token = useRef(0);
  const lastTarget = useRef<string | null>(null);
  const [stage, setStage] = useState(0);
  const [scrollRequest, setScrollRequest] = useState<{ id: string; token: number } | null>(null);

  const requestScroll = (id: string) => {
    token.current += 1;
    setScrollRequest({ id, token: token.current });
  };

  useLayoutEffect(() => {
    if (!scrollRequest) return;
    const container = scrollerRef.current;
    const target = container?.querySelector<HTMLElement>(`#${CSS.escape(scrollRequest.id)}`);
    if (!container || !target) return;
    const top =
      target.getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop - 12;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    container.scrollTo({ top: Math.max(0, top), behavior: reduceMotion ? 'auto' : 'smooth' });
  }, [scrollRequest]);

  const jumpToRecipe = () => {
    const id = pickJumpTarget(lastTarget.current, Math.random());
    lastTarget.current = id;
    setStage((current) => Math.max(current, stageForJumpTarget(id)));
    requestScroll(id);
  };

  const goTo = (id: AboutJumpId) => {
    lastTarget.current = id;
    setStage((current) => Math.max(current, stageForJumpTarget(id)));
    requestScroll(id);
  };

  const revealMore = () => {
    const next = Math.min(stage + 1, PUNCHLINE_STAGE);
    if (next === stage) return;
    setStage(next);
    requestScroll(`reveal-${next}`);
  };

  return (
    <>
      <div
        ref={scrollerRef}
        data-about-stage={stage}
        className="max-h-[min(82vh,46rem)] overflow-y-auto overscroll-contain px-6 py-6"
      >
        <DialogHeader className="pr-8 text-left">
          <DialogTitle className="font-serif text-[1.65rem] leading-tight font-bold">
            About Us (Please Keep Scrolling)
          </DialogTitle>
          <DialogDescription className="font-serif text-sm leading-relaxed italic">
            By Brynnleigh, wife, mama, weeknight visionary · Updated for cozy season · 47 min read
          </DialogDescription>
        </DialogHeader>

        <article className="font-serif text-[0.9375rem] leading-7 text-pretty">
          <JumpButton onClick={jumpToRecipe}>JUMP TO RECIPE</JumpButton>
          <p className="text-sm leading-relaxed text-muted-foreground italic">
            This post contains affiliate links, sponsored links and links to other links. If you buy a
            sheet pan, a good knife or meal prep containers through one, I may earn a small commission.
            The price does not change. Neither do I.
          </p>

          <p className="mt-6 font-semibold">Table of Contents</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            {TOC.map((item) => (
              <li key={item.id}>
                <button type="button" className={`text-left underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground ${focusable}`} onClick={() => goTo(item.id)}>
                  {item.label}
                </button>
              </li>
            ))}
            <li>
              <button
                type="button"
                className={`text-left underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground ${focusable}`}
                onClick={jumpToRecipe}
              >
                Recipe (coming soon)
              </button>
            </li>
          </ol>

          <JumpHeading id="before-we-get-started">Before We Get Started</JumpHeading>
          <p className="mt-3">
            Hi friends! Happy whatever day you’re reading this! If you’re new here, welcome. If you’re
            returning, you know I don’t like to waste your time, so I’ll keep this brief.
          </p>
          <p className="mt-3">
            When I say brief, I mean it. I’m a very brief person. People are always telling me,
            “Brynnleigh, that was brief,” or they would, if they were still in the room. Brevity is one
            of my core values, along with authenticity, hydration and brevity.
          </p>
          <p id={'intro-to-intro' satisfies AboutJumpId} className="mt-3">
            So without further ado, here is some further ado.
          </p>

          {stage >= 1 && (
            <div id="reveal-1">
              <JumpHeading id="the-best">
                The BEST Quick, Easy, Healthy Weeknight Meal (Quick! Easy! Healthy!)
              </JumpHeading>
              <p className="mt-3">
                If you found this page, you were probably searching for a quick easy healthy weeknight
                meal, or an easy healthy dinner for busy weeknights, or a 30 minute healthy dinner the
                whole family will love, or “food tonight fast” at 5:12 p.m. You’ve come to the right
                place! This ultimate step by step, beginner friendly guide has a printable recipe card
                further down, past the story, the tips, the swaps, the storage notes and the other story.
              </p>
              <p className="mt-3">This meal will CHANGE. YOUR. TUESDAY.</p>
              <p className="mt-3">But first, a little story.</p>

              <JumpHeading id="tuscany">It All Started in Tuscany</JumpHeading>
              <p className="mt-3">I have never been to Tuscany.</p>
              <p className="mt-3">
                But I once held a candle called Tuscany, and I was transported. Suddenly I was barefoot
                in a sun-drenched villa, wearing linen, laughing at something an old farmer named
                Giuseppe said. Giuseppe is not real. I think about him every day.
              </p>
              <p className="mt-3">
                When I returned (put the candle down), I turned to my husband, whom I refer to exclusively
                as The Hubs, and said, “We need to talk about dinner.”
              </p>
              <p className="mt-3">The Hubs said, “Great, what is it?”</p>
              <p className="mt-3">Reader, that was six years ago.</p>
              <JumpButton onClick={jumpToRecipe}>JUMP TO RECIPE</JumpButton>
            </div>
          )}

          {stage >= 2 && (
            <div id="reveal-2">
              <JumpHeading id="tuscany-taught">What Tuscany Taught Me (From the Candle)</JumpHeading>
              <p className="mt-3">
                In Tuscany, nobody rushes. Dinner is not a task. Dinner is a journey, and the journey is
                not a meal. Often there is no meal at all.
              </p>
              <p className="mt-3">
                Giuseppe once told me, “The tomato knows.” I asked what the tomato knows. He just smiled
                and faded, because the wick had burned out.
              </p>
              <p className="mt-3">
                I have since bought forty-one of those candles. The Hubs calls this “a fire hazard” and
                “our vacation fund.”
              </p>
              <Ad onClick={jumpToRecipe}>
                ADVERTISEMENT: Is your gutter lonely? Tap here. Tap anywhere. You have already tapped.
              </Ad>

              <JumpHeading id="why-love">Why You’ll LOVE This Meal</JumpHeading>
              <ul className="mt-3 list-disc space-y-1 pl-5">
                <li>It’s QUICK! Ready in just 30 minutes, not counting the other 90.</li>
                <li>It’s EASY! Only one pan, plus eleven bowls, a blender and a smaller, secret pan.</li>
                <li>It’s HEALTHY! It contains a leaf.</li>
                <li>
                  It’s KID-FRIENDLY! My children, Braxley, Oaklynn and Thermostat, have cried at it only
                  twice.
                </li>
              </ul>
              <p className="mt-3">
                It’s also high protein, veggie packed, crowd pleasing, meal prep friendly, budget
                friendly and on the table in about 30 minutes, depending on the story. It works as Sunday
                meal prep too, so this page can answer a second search without a second post.
              </p>

              <JumpHeading id="fall">But First, Fall</JumpHeading>
              <p className="mt-3">
                There’s just something about fall. The crisp air. The crunchy leaves. The way the light
                says, “Brynnleigh, buy a fourteenth blanket.”
              </p>
              <p className="mt-3">
                As the leaves turn, so do my thoughts, and they turn to nourishment. Warm, cozy, wholesome
                nourishment you can wrap around your soul like a chunky knit sweater (linked here, here,
                and accidentally here).
              </p>
              <p className="mt-3">This meal is also perfect for spring.</p>
              <div className="my-5 border border-foreground/15 bg-white/70 px-4 py-4 text-center">
                <p>
                  🔔 WAIT! Before you go! Get my FREE ebook, 7 Dinner Secrets Big Supper Doesn’t Want You
                  to Know.
                </p>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:justify-center">
                  <button type="button" className={`border border-foreground/30 bg-white px-3 py-1.5 text-sm hover:bg-[#faf6f1] ${focusable}`} onClick={jumpToRecipe}>
                    [ Yes, I love my family ]
                  </button>
                  <button type="button" className={`border border-foreground/30 bg-white px-3 py-1.5 text-sm hover:bg-[#faf6f1] ${focusable}`} onClick={jumpToRecipe}>
                    [ No, let them eat drywall ]
                  </button>
                </div>
              </div>
            </div>
          )}

          {stage >= 3 && (
            <div id="reveal-3">
              <JumpHeading id="more-fall">More Fall</JumpHeading>
              <p className="mt-3">
                I wasn’t finished. Can we talk about pumpkins? I own nineteen, and none are for eating.
                One is for the porch, one is for the other porch, and one I simply talk to.
              </p>
              <p className="mt-3">
                Last weekend we went to the orchard in matching flannel. Oaklynn bit a goose. Braxley got
                lost in a corn maze that was, technically, just corn. Thermostat remained at 68 degrees.
                Core memories were made!
              </p>
              <p className="mt-3">I took 600 photos, and I’ve included only 58 below.</p>
              <Photo>Photo: apple</Photo>
              <Photo>Photo: same apple, closer</Photo>
              <Photo>Photo: apple, but I’m laughing</Photo>
              <Photo>Photos 4–58: apple</Photo>
              <JumpButton onClick={jumpToRecipe}>JUMP TO RECIPE (for real this time)</JumpButton>

              <JumpHeading id="weeknight">What Is a Weeknight?</JumpHeading>
              <p className="mt-3">
                Great question! Many of you have been asking, by which I mean my SEO plugin has.
              </p>
              <p className="mt-3">
                A weeknight is a night that occurs during the week. Historians agree that people in the
                past also had them, and often ate during them.
              </p>

              <JumpHeading id="healthy">What Makes This Meal So Healthy?</JumpHeading>
              <p className="mt-3">
                Intention. I also use words like wholesome, clean, nourishing and protein-packed, which
                burns calories if you say them briskly.
              </p>

              <JumpHeading id="ingredients">Let’s Chat Ingredients</JumpHeading>
              <p className="mt-3 italic">(This is not the ingredient list. Please don’t get excited.)</p>
              <p className="mt-3">
                <Lead>Protein.</Lead> Use your favorite! If you don’t have a favorite protein, take some
                time away and find yourself.
              </p>
              <p className="mt-3">
                <Lead>Vegetables.</Lead> Any seasonal vegetable works, except the one you bought.
              </p>
              <p className="mt-3">
                <Lead>Grain.</Lead> I love an ancient grain. The older the better. Mine remembers things.
              </p>
              <p className="mt-3">
                <Lead>Sauce.</Lead> The star of the show! The recipe is in a separate post, which links
                back to this one.
              </p>
              <p className="mt-3">
                <Lead>Olive oil.</Lead> The healthy fat that lets a weeknight meal say healthy.
              </p>
              <p className="mt-3">
                <Lead>Salt and pepper.</Lead> To taste, which keeps the recipe flexible and the comments
                busy.
              </p>
              <p className="mt-3">
                <Lead>Garlic and onion.</Lead> Garlic makes it taste like you cooked. A diced onion builds
                flavor, which is both a step and a heading.
              </p>
              <p className="mt-3">
                <Lead>Lemon and fresh herbs.</Lead> These make it restaurant quality, which is what we call
                a Tuesday when the light is good.
              </p>
              <Ad onClick={jumpToRecipe}>
                ADVERTISEMENT: A video of a completely different dinner is now playing. It is following you
                down the page. The X to close it is one pixel wide.
              </Ad>
              <JumpButton onClick={jumpToRecipe}>SKIP THE STORY, JUMP TO RECIPE</JumpButton>
            </div>
          )}

          {stage >= 4 && (
            <div id="reveal-4">
              <JumpHeading id="pan">The Only Pan You’ll Ever Need (I Have Thirty)</JumpHeading>
              <p className="mt-3">
                People ask me what pan I use, and by people I mean the brand that sent me the pan. It’s
                the Heritage Hearth Artisan Everything Skillet in Whispering Oat. It sautés, it braises, it
                listens.
              </p>
              <p className="mt-3">Use code BRYNNLEIGH for 3% off, excluding all items.</p>
              <p className="mt-3">
                If you don’t have this pan, you can absolutely use another pan, and I will absolutely know.
              </p>

              <JumpHeading id="salt">A Note on Salt</JumpHeading>
              <p className="mt-3">
                I used to think salt was just salt. Then I did a deep dive, and by deep dive I mean I
                looked at the box. Now I keep flaky salt, pink salt, gray salt and a salt so rare that I’m
                not allowed to open it.
              </p>

              <JumpHeading id="tips">Expert Tips Before We Begin</JumpHeading>
              <ol className="mt-3 list-decimal space-y-2 pl-5">
                <li>Read the whole post before cooking. Then read it again. I have a mortgage.</li>
                <li>Meal prep on Sunday, so that you can also be tired on Sunday.</li>
                <li>Season with your heart, then with salt, then apologize to your heart.</li>
              </ol>

              <JumpHeading id="hubs">A Quick Update About The Hubs</JumpHeading>
              <p className="mt-3">
                Some of you have asked how The Hubs feels about waiting for dinner since 2020. He now
                spends his evenings in the garage, “building a birdhouse.” There is no wood out there.
                There is, I’ve noticed, a lot of takeout.
              </p>
              <p className="mt-3">Anyway! Dinner!</p>

              <JumpHeading id="ahead">Can I Make This Ahead of Time?</JumpHeading>
              <p className="mt-3">I certainly haven’t.</p>

              <JumpHeading id="substitute">Can I Substitute Chicken?</JumpHeading>
              <p className="mt-3">For what? We haven’t established anything.</p>
              <JumpButton onClick={jumpToRecipe}>JUMP TO RECIPE, WE PROMISE</JumpButton>

              <div>
                <PostHeading id={'people-also-ask' satisfies AboutJumpId}>People Also Ask</PostHeading>
                <dl className="mt-3 space-y-3">
                  <dt className="font-semibold">Is dinner healthy?</dt>
                  <dd>Dinner can be healthy, especially when it is healthy.</dd>
                  <dt className="mt-3 font-semibold">What is a quick weeknight meal?</dt>
                  <dd>A quick weeknight meal is a meal that is quick, on a weeknight, and a meal.</dd>
                  <dt className="mt-3 font-semibold">Can I air fry this?</dt>
                  <dd>You can air fry anything once.</dd>
                  <dt className="mt-3 font-semibold">Is this recipe gluten-free?</dt>
                  <dd>It is currently ingredient-free.</dd>
                  <dt className="mt-3 font-semibold">When is the recipe?</dt>
                  <dd>Such a good question! Keep reading.</dd>
                </dl>
              </div>
            </div>
          )}

          {stage >= 5 && (
            <div id="reveal-5">
              <PostHeading id={HOW_TO_SECTION_ID}>
                How to Make This Quick, Easy, Healthy Weeknight Meal
              </PostHeading>
              <p className="mt-3">
                Okay friends, the moment you’ve been waiting for! The reason we’re all here!
              </p>
              <p className="mt-3">
                <Lead>Step 1:</Lead> Preheat your oven.
              </p>
              <p className="mt-3">Or heat a skillet! This easy one pan meal is happy either way.</p>
              <p className="mt-3">
                <Lead>Step 2:</Lead> Toss the protein and vegetables with olive oil, salt, pepper and
                garlic. Pat the protein dry. Cut everything the same size. Do not crowd the pan, which is
                how a 30 minute meal becomes soggy and a new search.
              </p>
              <p className="mt-3">
                <Lead>Swaps!</Lead> Chickpeas make it vegetarian. Cauliflower rice makes it low carb. Leave
                out the gluten, which was barely invited. Add a fried egg and it’s breakfast-for-dinner, a
                phrase with its own audience.
              </p>
              <p className="mt-3">
                <Lead>Storage!</Lead> Keep the leftovers you don’t have yet in an airtight container for up
                to four days.
              </p>
              <p className="mt-3">
                <Lead>Step 3:</Lead> Spread everything on the sheet pan so it can get a little color, which
                is flavor and also a better thumbnail.
              </p>
              <p className="mt-3">Speaking of warmth, that reminds me of my grandmother.</p>

              <PostHeading>Nana’s Kitchen</PostHeading>
              <p className="mt-3">
                Nana was a tax attorney, so her cooking was mostly talking. Her kitchen had a window and
                warm afternoon light. She wore a floral apron and hummed. I stood on a rustic wooden stool
                while the house smelled like garlic and a vegetable.
              </p>
              <p className="mt-3">
                She would not begin with the ingredients. She would tell you where the meal came from. An
                aunt had the card. A neighbor had given it to the aunt. The neighbor had once carried a
                sensible, balanced plate to a church potluck, where people said it was good, and also that
                it felt light. After enough tellings, good and light became quick, easy and healthy.
              </p>
              <p className="mt-3">
                Then the card was lost for a winter, and she would describe the winter. In spring it turned
                up in a coat pocket, and she would describe the coat, the pocket and the potluck again,
                including the seven-layer bars. The amounts waited. In that kitchen, the amounts always
                waited.
              </p>
              <p className="mt-3">
                Nana always said, “Keep your receipts.” I think of that every time I cook. She also said,
                “Get out of my kitchen,” which I now have printed on a $64 reclaimed wood sign.
              </p>

              <PostHeading>A Word From Today’s Sponsor</PostHeading>
              <p className="mt-3">
                This post is brought to you by BoxBox, the subscription box that delivers boxes. I was
                skeptical at first, but then they paid me. Now my family can’t imagine life without boxes,
                mostly because we can’t find the door.
              </p>

              <PostHeading>My Gratitude Journal</PostHeading>
              <p className="mt-3">
                Today I am grateful for morning light, for ceramic mugs held with both hands, and for ad
                revenue calculated by time on page.
              </p>

              <aside id={RECIPE_CARD_SECTION_ID} className="my-6 border-2 border-foreground/80 bg-white px-4 py-4 text-center">
                <p className="font-bold tracking-wide">RECIPE CARD ⭐⭐⭐⭐⭐</p>
                <p className="text-sm">(5 stars from 1 vote, mine)</p>
                <p className="mt-2 text-sm">
                  Prep: soon · Cook: eventually · Scroll: eternal · Serves: advertisers
                </p>
                <p className="mt-3 text-sm italic">
                  This recipe card is loading. Please disable your ad blocker, your doubts and your hunger.
                </p>
              </aside>
              <JumpButton onClick={jumpToRecipe}>JUMP TO RECIPE</JumpButton>

              <PostHeading>1,847 Comments</PostHeading>
              <ul className="mt-3 space-y-3">
                <li>
                  <Comment name="Pam R." stars="⭐⭐">
                    I substituted everything with zucchini. Very disappointed.
                  </Comment>
                </li>
                <li>
                  <Comment name="KitchenDad77" stars="⭐⭐⭐⭐⭐">
                    Haven’t made it yet but it looks great!
                  </Comment>
                </li>
                <li>
                  <Comment name="Linda" stars="⭐">
                    Where is the food?
                  </Comment>
                  <p className="mt-1 border-l-2 border-foreground/20 pl-3">
                    <span className="font-semibold">Brynnleigh (Author)</span> So glad you loved it, Linda!!
                  </p>
                </li>
                <li>
                  <Comment name="Giuseppe">Please stop telling people about me.</Comment>
                </li>
                <li>
                  <Comment name="Dev_in_Ohio" stars="⭐⭐⭐">
                    I’ve been scrolling since March. My phone is hot. I have a beard now.
                  </Comment>
                </li>
                <li>
                  <Comment name="Marge T." stars="⭐⭐⭐⭐⭐">
                    My sister Carol would love this. Carol, if you see this, call me.
                  </Comment>
                </li>
                <li>
                  <Comment name="Carol" stars="⭐">
                    No.
                  </Comment>
                </li>
                <li>
                  <Comment name="The Hubs">Brynn, I ordered a pizza.</Comment>
                </li>
              </ul>

              <PostHeading>You Might Also Like</PostHeading>
              <ul className="mt-3 list-disc space-y-1 pl-5">
                <li>15-Minute Meals (Part 1 of 9)</li>
                <li>Slow Cooker Water</li>
                <li>31 Cereals to Pour This Holiday Season</li>
              </ul>
              <p className="mt-8 text-center text-xs tracking-[0.18em] text-muted-foreground">LOADING STEP 2…</p>
              <p className="mt-2 text-center text-xs tracking-[0.18em] text-muted-foreground">LOADING STEP 2…</p>
              <p className="mt-2 text-center text-xs tracking-[0.18em] text-muted-foreground">
                LOADING MORE FEELINGS ABOUT FALL…
              </p>
            </div>
          )}

          {stage >= PUNCHLINE_STAGE && (
            <div id="reveal-6" className="mt-8 border-t border-foreground/15 pt-6 font-sans">
              <h3 className="text-lg font-semibold">Had enough?</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                So had we. This app has no Tuscany, no Hubs, no pop-ups and no Giuseppe. Just ingredients,
                steps, and dinner.
              </p>
              <p className="mt-3 font-brand text-3xl text-primary">Just The Recipes.</p>
            </div>
          )}
        </article>
      </div>

      {stage < PUNCHLINE_STAGE && (
        <div className="border-t border-foreground/10 px-6 py-3">
          <Button type="button" variant="outline" className="w-full bg-white" onClick={revealMore}>
            {EXPAND_LABELS[stage]}
          </Button>
        </div>
      )}
    </>
  );
}

function JumpHeading({ id, children }: { id: AboutJumpId; children: ReactNode }) {
  return <PostHeading id={id}>{children}</PostHeading>;
}

function PostHeading({ id, children }: { id?: string; children: ReactNode }) {
  return <h3 id={id} className="mt-8 font-serif text-[1.35rem] leading-snug font-bold">{children}</h3>;
}

function Lead({ children }: { children: ReactNode }) {
  return <span className="font-semibold">{children}</span>;
}

function JumpButton({ children, onClick }: { children: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`my-5 w-full border-2 border-foreground px-3 py-2.5 text-center text-xs font-bold tracking-[0.14em] hover:bg-foreground hover:text-background ${focusable}`}
    >
      {children}
    </button>
  );
}

function Ad({ children, onClick }: { children: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`my-5 w-full border border-dashed border-foreground/30 bg-white/60 px-3 py-3 text-left text-sm leading-relaxed hover:bg-white ${focusable}`}
    >
      {children}
    </button>
  );
}

function Photo({ children }: { children: string }) {
  return (
    <div className="mt-3 flex h-20 items-center justify-center bg-white/70 text-sm text-muted-foreground">
      [{children}]
    </div>
  );
}

function Comment({ name, stars, children }: { name: string; stars?: string; children: ReactNode }) {
  return (
    <p>
      <span className="font-semibold">{name}</span>
      {stars ? ` ${stars}` : ''} {children}
    </p>
  );
}
