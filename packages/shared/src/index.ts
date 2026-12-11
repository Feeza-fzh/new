// All Zod schemas and pure functions for the plugin and backend to share.
// Never import Prisma, React, or Next.js from this package (A-04).

export {
  MainToUiMessage,
  UiToMainMessage,
  type MainToUi,
  type UiToMain,
} from './schemas/plugin-messages.js';

export {
  AuthUserSummary,
  DeviceApproveInput,
  DevicePollInput,
  DevicePollResponse,
  DeviceStartResponse,
  EmailSchema,
  LoginInput,
  PasswordForgotInput,
  PasswordResetInput,
  PasswordSchema,
  SignupInput,
} from './schemas/auth.js';

export {
  ProjectCreate,
  ProjectListQuery,
  ProjectSummary,
  ProjectType,
  ProjectUpdate,
} from './schemas/project.js';

export {
  DecisionCreate,
  DecisionListQuery,
  DecisionScope,
  DecisionStatus,
  DecisionUpdate,
  EvidenceLink,
  FigmaLinkInput,
  FrameNodeType,
  LinkRelinkInput,
  LinksAddInput,
  RevisionType,
  SupersedeInput,
} from './schemas/decision.js';

export { BillingPlanStatus } from './schemas/billing.js';

export {
  AppError,
  ApiErrorCode,
  ApiErrorBody,
  HTTP_STATUS,
  type ApiErrorCode as ApiErrorCodeType,
  type ApiErrorBody as ApiErrorBodyType,
} from './errors.js';

export { buildFigmaUrl } from './figma-url.js';
