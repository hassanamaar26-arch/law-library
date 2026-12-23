/** «جميع ما ذكر», «غير ما تم ذكره», «لا شيء مما سبق»…: options that only make sense after the others. */
export const CATCH_ALL = /^(جميع|كل) (ما (تم )?(ذكر|سبق|تقدم)|الإجابات|الاجابات)|^غير ما (تم )?ذكر|^لا شيء مما (تم )?(ذكر|سبق|تقدم)/;
export const isCatchAll = (o: string) => CATCH_ALL.test(o.trim());
