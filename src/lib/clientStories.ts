// These IDs refer only to public copies. Never link to a source document.
export interface ClientStory {
  id: number;
  name: string;
  quote: string;
  visible: boolean;
  photos?: string[];
}

export const clientStories: ClientStory[] = [
  { id: 5, name: 'Vyshnavi', quote: 'What I appreciate most about Akash is his knowledge, patience, and the way he explains the science behind training. He didn’t just give me workouts, he helped me understand my body and the importance of consistency.' },
  { id: 1, name: 'Kodal Reddy', quote: 'What amazes me even more is how much my functional fitness has improved. From being afraid of physical activities to completing 1,000 burpees in a single day, I’ve pushed beyond limits I never imagined I could cross.' },
  { id: 6, name: 'Aishwarya', quote: 'Training with Coach Akash turned things around. I started enjoying my workouts, seeing progress from the first month, and feeling more confident with every step.' },
  { id: 8, name: 'Harsha', quote: 'What I appreciated most was how flexible his training plans were around my university schedule and work commitments. The diet was equally practical, with simple, easy-to-prepare meals that saved me a lot of time without compromising my progress.' },
  { id: 4, name: 'Rishika', quote: 'Today, I wear what I love and feel confident in my own skin.' },
  { id: 2, name: 'Murali', quote: 'I’m truly thankful to Akash for guiding me at every step and helping me become a healthier, stronger, and more confident version of myself.' },
  { id: 9, name: 'Mounika', quote: 'Motherhood changed my body, but this journey helped me rediscover my strength and confidence!' },
  { id: 13, name: 'Trinath', quote: 'I wanted to lose my belly fat, but more importantly, I needed a plan that worked around my busy lifestyle. Coach Akash helped me achieve exactly that through personalized training and nutrition.' },
  { id: 3, name: 'Nithin', quote: 'This is just the beginning. With Akash Sir’s continued guidance, I’m now working towards losing another 10 kg and achieving my fitness goals. Truly grateful for his support throughout this journey!' },
  { id: 10, name: 'Pranay', quote: 'It wasn’t just about getting lighter, it was about building a stronger, leaner physique.' },
  { id: 11, name: 'Ravi', quote: 'Today, I’m not just lighter; I’m stronger, fitter and more confident.' },
  { id: 12, name: 'Santosh', quote: 'Despite trying different training methods, achieving my dream physique always seemed out of reach. With Coach Akash’s guidance, I finally made it happen!' },
  { id: 7, name: 'Akshij', quote: 'The best part? I improved my football performance and finally earned a place on my school’s football team!' },
].map(story => ({ ...story, visible: true }));

// Only display pairs that have been cleared for public use.
export const hasPublicPhotos = (id: number) => Number.isInteger(id) && id >= 1 && id <= 13;

export function storyPhotos(story: ClientStory) {
  return hasPublicPhotos(story.id)
    ? [0, 1].map(n => `/testimonials/${story.id}-${n}.webp`)
    : (story.photos ?? []).filter(url => url?.trim()).slice(0, 2);
}

type Feedback = {name:string;quote:string};
export function publishedFeedback(stories:ClientStory[], testimonials:Feedback[]) {
  const entries = [
    ...stories.filter(story=>story.visible).map(story=>({...story,images:storyPhotos(story)})),
    ...testimonials.map(item=>({...item,images:[] as string[]})),
  ];
  const names = new Set(stories.filter(story=>story.visible).map(row=>row.name.trim().replace(/\s+/g,' ').toLowerCase()).filter(Boolean));
  return {
    entries, coachedMinimum:names.size,
    photos:new Set(entries.flatMap(entry=>entry.images)).size,
  };
}
