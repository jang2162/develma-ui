/** `Field` 의 조각. */
const FIELD_ROOT = "ui:flex ui:flex-col ui:gap-1";

const FIELD_LABEL = "ui:relative ui:text-sub ui:font-semibold ui:text-fg";

const FIELD_REQUIRED = "ui:ms-0.5 ui:text-danger-text";

const FIELD_ERROR = "ui:text-sub ui:text-danger-text";

/** 빈 자리가 아래위의 사이를 벌리지 않게 사이 하나를 되돌린다. */
const FIELD_NO_ERROR = "ui:-mt-1";

const FIELD_DESCRIPTION = "ui:text-sub ui:text-muted";

export { FIELD_DESCRIPTION, FIELD_ERROR, FIELD_LABEL, FIELD_NO_ERROR, FIELD_REQUIRED, FIELD_ROOT };
