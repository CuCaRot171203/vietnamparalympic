"use client";

import { apiClient } from "@/lib/api-client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { ConfigProvider, DatePicker, Select, notification, theme } from "antd";
import viVN from "antd/locale/vi_VN";
import enUS from "antd/locale/en_US";
import dayjs from "dayjs";
import "dayjs/locale/vi";
import { useTheme } from "next-themes";
import AuthShell from "@/components/AuthShell";
import styles from "../login/login.module.css";
import Link from "next/link";
import {
  Mail,
  Lock,
  User,
  Phone,
  Calendar,
  Users,
  Eye,
  EyeOff,
  Loader2,
  ArrowRight,
} from "lucide-react";
import { z } from "zod";

const registerValidation = z.object({
  fullName: z.string().min(1, "Vui lòng nhập họ tên"),
  email: z.string().email("Email không hợp lệ"),
  password: z.string().min(8, "Mật khẩu tối thiểu 8 ký tự"),
  dob: z.string().min(1, "Vui lòng chọn ngày sinh"),
});

export default function RegisterPage() {
  const locale = useLocale();
  const vi = locale === "vi";
  const { resolvedTheme } = useTheme();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [dob, setDob] = useState("");
  const [gender, setGender] = useState("MALE");
  const [role, setRole] = useState("USER");
  const [notificationApi, notificationContextHolder] = notification.useNotification({
    placement: "topRight",
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const showError = (description: string) => {
    notificationApi.error({
      key: "register-error",
      title: vi ? "Đăng ký thất bại" : "Registration failed",
      description,
      duration: 6,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    notificationApi.destroy("register-error");
    setFieldErrors({});

    const validation = registerValidation.safeParse({
      fullName,
      email,
      password,
      dob,
    });
    if (!validation.success) {
      const errors: Record<string, string> = {};
      validation.error.issues.forEach((err: any) => {
        if (err.path[0]) errors[err.path[0]] = err.message;
      });
      setFieldErrors(errors);
      showError(validation.error.issues.map((issue) => issue.message).join("\n"));
      return;
    }

    setLoading(true);

    try {
      const res = await apiClient.request("/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          password,
          phoneNumber,
          dob,
          gender,
          role,
        }),
      });

      if (!res.ok) {
        // Read the raw envelope: res.json() unwraps it and drops the error message.
        const message: unknown = res.data?.message;
        const description = Array.isArray(message)
          ? message.filter((item): item is string => typeof item === "string").join("\n")
          : typeof message === "string"
            ? message
            : "";
        showError(
          description === "Email already exists" && vi
            ? "Email đã được sử dụng. Vui lòng đăng nhập hoặc khôi phục mật khẩu."
            : description ||
                (vi
                  ? "Không thể đăng ký. Vui lòng thử lại."
                  : "Unable to register. Please try again.")
        );
        return;
      }

      router.push("/" + locale + "/login?registered=true");
    } catch (err) {
      showError(vi ? "Có lỗi xảy ra khi kết nối máy chủ" : "Unable to connect to the server");
    } finally {
      setLoading(false);
    }
  };

  const field = (
    id: string,
    label: string,
    type: string,
    value: string,
    change: (value: string) => void,
    Icon: typeof User,
    placeholder = "",
    errorKey?: string,
    autoComplete?: string
  ) => (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <div className={styles.inputWrap} data-invalid={Boolean(errorKey && fieldErrors[errorKey])}>
        <Icon size={17} aria-hidden="true" />
        <input
          id={id}
          name={id}
          type={type}
          value={value}
          onChange={(event) => change(event.target.value)}
          placeholder={placeholder}
          required
          autoComplete={autoComplete}
          aria-invalid={Boolean(errorKey && fieldErrors[errorKey])}
          aria-describedby={errorKey && fieldErrors[errorKey] ? id + "-error" : undefined}
        />
      </div>
      {errorKey && fieldErrors[errorKey] && (
        <p className={styles.fieldError} id={id + "-error"}>
          {fieldErrors[errorKey]}
        </p>
      )}
    </div>
  );
  return (
    <ConfigProvider
      locale={vi ? viVN : enUS}
      theme={{
        algorithm: resolvedTheme === "dark" ? theme.darkAlgorithm : theme.defaultAlgorithm,
        token: { colorPrimary: "#e10e20", borderRadius: 13, controlHeight: 48, fontSize: 13 },
      }}
    >
      <AuthShell locale={locale} mode="register">
        {notificationContextHolder}
        <div className={styles.formContent}>
          <span className={styles.headingIcon}>
            <User size={22} aria-hidden="true" />
          </span>
          <p className={styles.formEyebrow}>
            {vi ? "Trở thành một phần của cộng đồng" : "Become part of the community"}
          </p>
          <h1>{vi ? "Đăng ký tài khoản" : "Create an account"}</h1>
          <p className={styles.intro}>
            {vi
              ? "Bắt đầu hành trình của bạn cùng Vietnam ParaSports."
              : "Start your journey with Vietnam ParaSports."}
          </p>
          <form onSubmit={handleSubmit} aria-busy={loading}>
            <fieldset className={styles.fields} disabled={loading}>
              <div className={styles.registerGrid}>
                <div>
                  <h2 className={styles.groupTitle}>
                    {vi ? "Thông tin tài khoản" : "Account details"}
                  </h2>
                  {field(
                    "register-fullname",
                    vi ? "Họ và tên" : "Full name",
                    "text",
                    fullName,
                    setFullName,
                    User,
                    vi ? "Họ tên của bạn" : "Your full name",
                    "fullName",
                    "name"
                  )}
                  {field(
                    "register-email",
                    "Email",
                    "email",
                    email,
                    setEmail,
                    Mail,
                    "name@example.com",
                    "email",
                    "email"
                  )}
                  <div className={styles.field}>
                    <label htmlFor="register-password">{vi ? "Mật khẩu" : "Password"}</label>
                    <div className={styles.inputWrap} data-invalid={Boolean(fieldErrors.password)}>
                      <Lock size={17} aria-hidden="true" />
                      <input
                        id="register-password"
                        name="password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        minLength={8}
                        required
                        placeholder={vi ? "Tối thiểu 8 ký tự" : "At least 8 characters"}
                        aria-invalid={Boolean(fieldErrors.password)}
                        aria-describedby={
                          fieldErrors.password ? "register-password-error" : undefined
                        }
                      />
                      <button
                        type="button"
                        className={styles.passwordToggle}
                        onClick={() => setShowPassword((value) => !value)}
                        aria-label={
                          showPassword
                            ? vi
                              ? "Ẩn mật khẩu"
                              : "Hide password"
                            : vi
                              ? "Hiện mật khẩu"
                              : "Show password"
                        }
                        aria-pressed={showPassword}
                      >
                        {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>
                    {fieldErrors.password && (
                      <p className={styles.fieldError} id="register-password-error">
                        {fieldErrors.password}
                      </p>
                    )}
                  </div>
                </div>
                <div>
                  <h2 className={styles.groupTitle}>{vi ? "Hồ sơ cá nhân" : "Your profile"}</h2>
                  {field(
                    "register-phone",
                    vi ? "Số điện thoại" : "Phone number",
                    "tel",
                    phoneNumber,
                    setPhoneNumber,
                    Phone,
                    vi ? "Số điện thoại liên hệ" : "Your phone number",
                    undefined,
                    "tel"
                  )}
                  <div className={styles.twoFields}>
                    <div className={styles.field}>
                      <label htmlFor="register-dob">{vi ? "Ngày sinh" : "Date of birth"}</label>
                      <DatePicker
                        id="register-dob"
                        className={styles.antdControl}
                        value={dob ? dayjs(dob) : null}
                        onChange={(date) => setDob(date ? date.format("YYYY-MM-DD") : "")}
                        format="DD/MM/YYYY"
                        placeholder={vi ? "Chọn ngày sinh" : "Select date of birth"}
                        maxDate={dayjs().endOf("day")}
                        disabled={loading}
                        status={fieldErrors.dob ? "error" : undefined}
                        aria-required="true"
                        aria-invalid={Boolean(fieldErrors.dob)}
                        aria-describedby={fieldErrors.dob ? "register-dob-error" : undefined}
                        suffixIcon={<Calendar size={17} aria-hidden="true" />}
                      />
                      {fieldErrors.dob && (
                        <p className={styles.fieldError} id="register-dob-error">
                          {fieldErrors.dob}
                        </p>
                      )}
                    </div>
                    <div className={styles.field}>
                      <label htmlFor="register-gender">{vi ? "Giới tính" : "Gender"}</label>
                      <Select
                        id="register-gender"
                        className={styles.antdControl}
                        value={gender}
                        onChange={setGender}
                        disabled={loading}
                        options={[
                          { value: "MALE", label: vi ? "Nam" : "Male" },
                          { value: "FEMALE", label: vi ? "Nữ" : "Female" },
                          { value: "OTHER", label: vi ? "Khác" : "Other" },
                        ]}
                      />
                    </div>
                  </div>
                  <div className={styles.field}>
                    <label htmlFor="register-role">
                      {vi ? "Vai trò trong cộng đồng" : "Community role"}
                    </label>
                    <Select
                      id="register-role"
                      className={styles.antdControl}
                      value={role}
                      onChange={setRole}
                      disabled={loading}
                      prefix={<Users size={17} aria-hidden="true" />}
                      options={[
                        { value: "USER", label: vi ? "Thành viên" : "Member" },
                        {
                          value: "ATHLETE",
                          label: vi ? "Vận động viên khuyết tật" : "Para athlete",
                        },
                        {
                          value: "COACH",
                          label: vi ? "Huấn luyện viên / Giảng viên" : "Coach / Instructor",
                        },
                        {
                          value: "ASSISTANT",
                          label: vi ? "Người hỗ trợ chuyên môn" : "Sport assistant",
                        },
                      ]}
                    />
                  </div>
                </div>
              </div>
              <button type="submit" className={styles.submit}>
                {loading ? (
                  <>
                    <Loader2 size={17} className={styles.spinner} />
                    {vi ? "Đang tạo tài khoản..." : "Creating account..."}
                  </>
                ) : (
                  <>
                    {vi ? "Đăng ký tài khoản" : "Create account"}
                    <ArrowRight size={17} aria-hidden="true" />
                  </>
                )}
              </button>
            </fieldset>
          </form>
          <div className={styles.formFooter}>
            <p>
              {vi ? "Đã có tài khoản?" : "Already a member?"}{" "}
              <Link href={"/" + locale + "/login"}>
                {vi ? "Đăng nhập ngay" : "Sign in"}
                <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </p>
          </div>
        </div>
      </AuthShell>
    </ConfigProvider>
  );
}
