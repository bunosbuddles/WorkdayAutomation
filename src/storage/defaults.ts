import type { ExtensionCache, UserProfile } from "../types";

export const defaultProfile: UserProfile = {
  identity: {
    first_name: "",
    last_name: "",
    full_name: ""
  },
  contact: {
    email: "",
    phone: "",
    phone_device_type: "Mobile"
  },
  links: {
    linkedin: "",
    github: "",
    portfolio: ""
  },
  workAuthorization: {
    authorized_us: "Yes",
    requires_sponsorship: "No"
  },
  compensation: {
    salary_expectation: "",
    salary_history: ""
  },
  location: {
    address_line_1: "",
    address_line_2: "",
    city: "",
    state: "",
    country: "",
    postal_code: "",
    remote_preference: ""
  },
  availability: {
    start_date: "",
    notice_period: "",
    source: "Career Site"
  },
  workExperience: {
    job_title: "",
    company_name: "",
    location: "",
    currently_work_here: "No",
    start_month: "",
    start_year: "",
    end_month: "",
    end_year: "",
    role_description: ""
  },
  education: {
    school_name: "",
    degree: "",
    field_of_study: "",
    first_year_attended: ""
  },
  eeocPolicy: {
    gender: "Prefer not to answer",
    race_ethnicity: "Prefer not to answer",
    veteran_status: "Prefer not to answer",
    disability: "Prefer not to answer"
  },
  proofPoints: [],
  llm: {
    baseUrl: "https://api.openai.com/v1",
    apiKey: "",
    model: "gpt-4o-mini"
  }
};

export const defaultCache: ExtensionCache = {
  fieldMappings: {},
  jobContexts: {},
  generatedAnswers: {}
};
