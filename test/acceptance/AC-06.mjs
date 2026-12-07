// A search page with no usable result is never cached: the next identical search asks YouTube again.
// Reproduces the prod incident where blank rows were served for the whole cache lifetime.
import { installFakeFetch, json, status } from "../helpers.mjs";

const { resetForTesting, searchVideos } = await import("../../dist/utils/youtube-api.js");

// A search response YouTube can legitimately send: a well-formed page with nothing in it.
const EMPTY_SEARCH = { contents: { twoColumnSearchResultsRenderer: { primaryContents: { sectionListRenderer: { contents: [] } } } }, estimatedResults: "0" };

export default async function check() {
  resetForTesting({ retrievePlayer: false });
  const fake = installFakeFetch([
    [/sw\.js_data|v1\/config/, status(500)],
    [/v1\/search/, json(EMPTY_SEARCH)],
  ]);
  try {
    const options = { query: "cache probe", maxResults: 5, sortBy: "relevance", uploadDate: "any", videoDuration: "any" };
    const searchCalls = () => fake.calls.filter((call) => call.url.includes("/v1/search")).length;
    const first = await searchVideos(options);
    if (first.results.length !== 0) throw new Error(`expected an empty page from the stub, got ${first.results.length} results`);
    const callsAfterFirst = searchCalls();
    await searchVideos(options);
    if (searchCalls() === callsAfterFirst) {
      throw new Error("an empty search page was cached: the second identical search did not reach YouTube");
    }
  } finally {
    fake.restore();
    resetForTesting({ retrievePlayer: true });
  }
}
