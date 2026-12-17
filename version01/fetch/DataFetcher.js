// Compatibility exports for any code that still imports the former data module.
export { getDilemma as fetchDilemmaContent } from "../services/dilemmaService";
export { getVoteState, recordVote as updateVotes } from "../services/voteService";
