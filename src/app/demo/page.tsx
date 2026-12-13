import type { Metadata } from "next";
import Link from "next/link";
import { ShotCard } from "@/components/shot-card";
import { templateScenes } from "@/lib/template-script";

export const metadata: Metadata = { title: "Demo diary" };

// The real demo diary (finished pages, real photos) is built in Phase 4.
// Until then, this shows a full ready-made storyboard with no sign-in.
export default function DemoPage() {
  const scenes = templateScenes("heist", 6);
  return (
    <div className="space-y-6 pt-6">
      <div>
        <p className="text-xs text-slate">Heist · Mumbai · sample</p>
        <h1 className="title text-2xl">The Colaba job</h1>
        <p className="text-sm">A sample storyboard. The finished storybook demo is coming soon.</p>
      </div>
      <ol className="space-y-5">
        {scenes.map((s) => (
          <li key={s.order_index}>
            <ShotCard
              card={{
                scene: s.order_index + 1,
                location: s.landmark_name,
                title: s.scene_title,
                beat: s.story_beat,
                pose: s.pose,
                angle: s.angle,
                prop: s.prop,
                dialogue: s.dialogue,
              }}
            />
          </li>
        ))}
      </ol>
      <Link href="/diaries/new" className="btn-primary w-full">
        Start your own diary
      </Link>
    </div>
  );
}
