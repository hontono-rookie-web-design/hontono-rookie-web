import SharedVoteContent, {
  getGroups as getSharedGroups,
} from "@/components/vote/VoteContent";

export async function getGroups() {
  return getSharedGroups("preliminaries");
}

export default function VoteContent({ group }: { group?: number }) {
  return <SharedVoteContent stage="preliminaries" group={group} />;
}
