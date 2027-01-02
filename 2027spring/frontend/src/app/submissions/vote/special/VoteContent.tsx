import SharedVoteContent, {
  getGroups as getSharedGroups,
} from "@/components/vote/VoteContent";

export async function getGroups() {
  return getSharedGroups("special");
}

export default function VoteContent({ group }: { group?: number }) {
  return <SharedVoteContent stage="special" group={group} />;
}
