import {useAuth} from "../hooks/useAuth";
import {FieldError, useForm, FormInputs} from "@mcc/features";
import LoggingIn from "./LoggingIn";
import {AnimatePresence, Icon, motion} from "@mcc/ui";
import {extractApiError} from "@mcc/api";
import {User} from "@mcc/types";

export const LoginForm = ({
  more = true,
  showForgotPassword,
  onSuccess,
  whatsAppHref,
  allowUsername = false,
}: {
  more?: boolean;
  /** Independent of `more` -- every app benefits from a working password
   * reset, self-registering or not, so this isn't bundled into the same
   * flag as the Back/Sign-up links. Defaults to `more`'s own value, so
   * every existing caller keeps its exact current behavior (an explicit
   * more={false} page stays without the link, since its app doesn't have
   * a /forget-password route yet) until it opts in explicitly. */
  showForgotPassword?: boolean;
  onSuccess?: (user: User) => void;
  /** Where the "Log in with WhatsApp" page lives; the link only shows when set. */
  whatsAppHref?: string;
  /** The student app: a child set up by a parent may sign in with a username instead of an email address. */
  allowUsername?: boolean;
}) => {
  const resolvedShowForgotPassword = showForgotPassword ?? more;
  const {loginMutation} = useAuth();
  const {register, formState, handleSubmit} = useForm<LoginFormInputs>();
  const errors = formState.errors;

  const onSubmit = (data: LoginFormInputs) => {
    loginMutation.mutate(
      {email: data.email, password: data.password},
      {onSuccess: (responseData) => onSuccess?.(responseData.user)},
    );
  };

  return (
    <AnimatePresence mode="wait">
      {loginMutation.isPending ? (
        <motion.div
          key="loading"
          layout
          initial={{opacity: 0, scale: 0.96}}
          animate={{opacity: 1, scale: 1}}
          exit={{opacity: 0, scale: 0.96}}
          transition={{duration: 0.35, ease: "easeInOut"}}
          className="w-full"
        >
          <motion.div layoutId="auth-card">
            <LoggingIn />
          </motion.div>
        </motion.div>
      ) : (
        <motion.div
          key="form"
          // layout
          initial={{opacity: 0, scale: 0.96}}
          animate={{opacity: 1, scale: 1}}
          exit={{opacity: 0, scale: 0.96}}
          transition={{duration: 0.35, ease: "easeInOut"}}
          className="w-full"
        >
          <motion.div layoutId="auth-card">
            <div className="mt-8 mb-6">
              <h4 className="text-xl font-semibold">Log in to SmartLearnersHQ</h4>
              <p className="text-muted text-sm">Sign in to continue learning</p>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <FormInputs
                label={allowUsername ? "Email or username" : "Email"}
                type={allowUsername ? "text" : "email"}
                placeholder={allowUsername ? "Your email address or username" : "Enter your email address"}
                // A phone would otherwise capitalise or "correct" a username.
                inputProps={allowUsername ? {autoCapitalize: "none", autoCorrect: "off", spellCheck: false, autoComplete: "username"} : undefined}
                registration={register("email", {
                  required: allowUsername ? "Enter your email or username" : "Email is required",
                })}
                errors={errors.email as FieldError}
              />
              <FormInputs
                label="Password"
                type="password"
                placeholder="Enter your password"
                registration={register("password", {
                  required: "Password is required",
                  minLength: {
                    value: 6,
                    message: "Password must be at least 6 characters",
                  },
                })}
                errors={errors.password as FieldError}
                isPassword
              />

              {loginMutation.isError && (
                <p className="text-red-500 text-sm text-center">
                  {extractApiError(
                    loginMutation.error,
                    allowUsername ? "Invalid sign-in details" : "Invalid email or password",
                  )}
                </p>
              )}

              <motion.button
                type="submit"
                layoutId="auth-button"
                className="bg-primary text-white border-muted/50 border shadow-sm dark:shadow-primary flex items-center justify-center gap-2 cursor-pointer hover:bg-primary/90 mx-auto rounded-full py-2.5 w-full font-medium active:scale-95 outline-primary/50 focus:outline transition-all duration-300"
              >
                Log in
              </motion.button>
              {(more || resolvedShowForgotPassword) && (
                <div className="flex items-center justify-between gap-3">
                  {more ? (
                    <a
                      href="/signup"
                      className="flex-1 text-sm text-black dark:text-muted flex items-center justify-start gap-2 cursor-pointer hover:text-primary transition-all duration-300 w-fit"
                    >
                      <Icon icon="eva:arrow-back-outline" size={24} />
                      <span>Back</span>
                    </a>
                  ) : (
                    <span />
                  )}
                  {resolvedShowForgotPassword && (
                    <a
                      href="/forget-password"
                      className="flex-1 text-sm text-black dark:text-muted flex items-center justify-end gap-2 cursor-pointer hover:text-primary transition-all duration-300 w-fit"
                    >
                      Forget Password?
                    </a>
                  )}
                </div>
              )}
            </form>

            {whatsAppHref && (
              <p className="text-sm text-center mt-4 dark:text-muted">
                <a
                  href={whatsAppHref}
                  className="underline cursor-pointer text-black dark:text-white hover:text-primary transition-all duration-300"
                >
                  Log in with WhatsApp instead
                </a>
              </p>
            )}

            {more && (
              <p className="text-sm text-center mt-4 dark:text-muted">
                Don&apos;t have an account?{" "}
                <a
                  href="/signup"
                  className="underline cursor-pointer text-black dark:text-white hover:text-primary transition-all duration-300"
                >
                  Sign Up
                </a>
              </p>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

interface LoginFormInputs {
  email: string;
  password: string;
}
