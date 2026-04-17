import type { ExtensionCache, UserProfile } from "../types";
import { defaultCache, defaultProfile } from "./defaults";

const PROFILE_KEY = "wa_profile";
const CACHE_KEY = "wa_cache";

function mergeProfile(profile?: Partial<UserProfile>): UserProfile {
  const merged = {
    ...defaultProfile,
    ...profile,
    identity: { ...defaultProfile.identity, ...profile?.identity },
    contact: { ...defaultProfile.contact, ...profile?.contact },
    links: { ...defaultProfile.links, ...profile?.links },
    workAuthorization: { ...defaultProfile.workAuthorization, ...profile?.workAuthorization },
    compensation: { ...defaultProfile.compensation, ...profile?.compensation },
    location: { ...defaultProfile.location, ...profile?.location },
    availability: { ...defaultProfile.availability, ...profile?.availability },
    workExperience: { ...defaultProfile.workExperience, ...profile?.workExperience },
    education: { ...defaultProfile.education, ...profile?.education },
    eeocPolicy: { ...defaultProfile.eeocPolicy, ...profile?.eeocPolicy },
    llm: { ...defaultProfile.llm, ...profile?.llm },
    proofPoints: profile?.proofPoints ?? defaultProfile.proofPoints
  };
  const legacyLocation = profile?.location as Record<string, string> | undefined;
  if (!merged.location.address_line_1 && legacyLocation?.address) {
    merged.location.address_line_1 = legacyLocation.address;
  }
  return merged;
}

export async function getProfile(): Promise<UserProfile> {
  const data = await chrome.storage.local.get(PROFILE_KEY);
  return mergeProfile(data[PROFILE_KEY] as Partial<UserProfile> | undefined);
}

export async function saveProfile(profile: UserProfile): Promise<void> {
  await chrome.storage.local.set({ [PROFILE_KEY]: profile });
}

export async function getCache(): Promise<ExtensionCache> {
  const data = await chrome.storage.local.get(CACHE_KEY);
  const cache = data[CACHE_KEY] as Partial<ExtensionCache> | undefined;
  return {
    fieldMappings: { ...defaultCache.fieldMappings, ...cache?.fieldMappings },
    jobContexts: { ...defaultCache.jobContexts, ...cache?.jobContexts },
    generatedAnswers: { ...defaultCache.generatedAnswers, ...cache?.generatedAnswers }
  };
}

export async function saveCache(cache: ExtensionCache): Promise<void> {
  await chrome.storage.local.set({ [CACHE_KEY]: cache });
}

export async function deleteAllLocalData(): Promise<void> {
  await chrome.storage.local.remove([PROFILE_KEY, CACHE_KEY]);
}
