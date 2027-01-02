import { CONFIG } from "@/config/config";
import CardEditor from "./CardEditor";

export const metadata = {
  title: "参加表明カードメーカー | " + CONFIG.event.name,
  description: CONFIG.event.name + "の参加表明カードメーカー（仮デザイン）",
};

export default function ParticipationCardPage() {
  return <CardEditor eventName={CONFIG.event.name} />;
}
