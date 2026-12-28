import mongoose from "mongoose";

const companyDetailsSchema = new mongoose.Schema(
  {
    legalCompanyName: { type: String, trim: true, default: "" },
    registrationCountry: { type: String, trim: true, default: "" },
    businessEmail: { type: String, trim: true, lowercase: true, default: "" },
    designation: { type: String, trim: true, default: "" },
  },
  { _id: false }
);

const investorProfileSchema = new mongoose.Schema(
  {
    investmentExperience: { type: String, trim: true, default: "" },
    investmentInterests: { type: [String], default: [] },
    investmentRange: { type: String, trim: true, default: "" },
    preferredDuration: { type: String, trim: true, default: "" },
    investmentObjectives: { type: [String], default: [] },
    otherObjective: { type: String, trim: true, default: "" },
    riskPreference: { type: String, trim: true, default: "" },
    referralSource: { type: String, trim: true, default: "" },
    referralCode: { type: String, trim: true, default: "" },
    additionalComments: { type: String, trim: true, default: "" },
  },
  { _id: false }
);

const moneyEstimateSchema = new mongoose.Schema(
  {
    amount: { type: Number, min: 0, default: null },
    currency: { type: String, trim: true, uppercase: true, default: "USD" },
  },
  { _id: false }
);

const equityEstimateSchema = new mongoose.Schema(
  {
    amount: { type: Number, min: 0, default: null },
    currency: { type: String, trim: true, uppercase: true, default: "USD" },
    notDetermined: { type: Boolean, default: false },
  },
  { _id: false }
);

const borrowerProfileSchema = new mongoose.Schema(
  {
    companyName: { type: String, trim: true, default: "" },
    registrationCountry: { type: String, trim: true, default: "" },
    designation: { type: String, trim: true, default: "" },
    financingPurpose: { type: String, trim: true, default: "" },
    fundingRequirement: { type: String, trim: true, default: "" },
    projectDescription: { type: String, trim: true, default: "" },
    propertyCountry: { type: String, trim: true, default: "" },
    propertyState: { type: String, trim: true, default: "" },
    propertyCity: { type: String, trim: true, default: "" },
    propertyAddress: { type: String, trim: true, default: "" },
    propertyType: { type: String, trim: true, default: "" },
    estimatedPropertyValue: { type: moneyEstimateSchema, default: undefined },
    existingEquity: { type: equityEstimateSchema, default: undefined },
    preferredLoanDuration: { type: String, trim: true, default: "" },
    fundingTimeline: { type: String, trim: true, default: "" },
    existingLiabilities: { type: String, trim: true, default: "" },
    previousFundraisingExperience: { type: String, trim: true, default: "" },
    referralSource: { type: String, trim: true, default: "" },
    referralCode: { type: String, trim: true, default: "" },
    additionalComments: { type: String, trim: true, default: "" },
  },
  { _id: false }
);

const consentsSchema = new mongoose.Schema(
  {
    termsAccepted: { type: Boolean, default: false },
    privacyAccepted: { type: Boolean, default: false },
    marketingOptIn: { type: Boolean, default: false },
    consentedAt: { type: Date, default: null },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    password: {
      type: String,
      required: true,
      minlength: 8,
      select: false,
    },

    role: {
      type: String,
      enum: ["investor", "borrower", "admin"],
      default: "investor",
    },

    adminAccessLevel: {
      type: String,
      enum: [
        "super_admin",
        "content_editor",
        "hr_manager",
        "marketing_manager",
        "compliance_editor",
        "viewer",
      ],
      default: "super_admin",
    },

    adminPermissions: {
      type: [String],
      default: undefined,
    },

    adminDepartment: {
      type: String,
      trim: true,
      maxlength: 100,
      default: "",
    },

    adminTitle: {
      type: String,
      trim: true,
      maxlength: 100,
      default: "",
    },

    isEmailVerified: {
      type: Boolean,
      default: false,
    },

    phone: {
      type: String,
      trim: true,
      default: "",
    },

    countryOfResidence: {
      type: String,
      trim: true,
      default: "",
    },

    customerType: {
      type: String,
      enum: ["individual", "company", "institution"],
      default: "individual",
    },

    companyDetails: {
      type: companyDetailsSchema,
      default: undefined,
    },

    investorProfile: {
      type: investorProfileSchema,
      default: undefined,
    },

    borrowerProfile: {
      type: borrowerProfileSchema,
      default: undefined,
    },

    consents: {
      type: consentsSchema,
      default: undefined,
    },

    onboardingCompleted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

const User = mongoose.models.User || mongoose.model("User", userSchema);

export default User;
