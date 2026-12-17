import {
  Body,
  Button,
  Container,
  Head,
  Hr,
  Html,
  Section,
  Tailwind,
  Text,
} from '@react-email/components'

interface ForgotPasswordEmailProps {
  resetUrl: string
  userName: string
  userEmail: string
}

export function ForgotPasswordEmail(props: ForgotPasswordEmailProps) {
  const { userName, userEmail, resetUrl } = props

  const currentYear = new Date().getFullYear()

  return (
    <Html lang="en" dir="ltr">
      <Tailwind>
        <Head />
        <Body className="bg-zinc-100 py-[40px] font-sans">
          <Container className="mx-auto w-[600px] rounded-[8px] bg-white p-[40px]">
            {/* Header */}
            <Section className="mb-[32px] text-center">
              <Text className="m-0 text-[32px] font-bold text-gray-900">Reset Your Password</Text>
              <Text className="m-0 mt-[8px] text-[16px] text-gray-600">
                We received a request to reset your password
              </Text>
            </Section>

            {/* Main Content */}
            <Section className="mb-[32px]">
              <Text className="mb-[16px] text-[16px] leading-[24px] text-gray-700">
                Hello, {userName}
              </Text>
              <Text className="mb-[16px] text-[16px] leading-[24px] text-gray-700">
                We received a request to reset the password for your account associated with{' '}
                <strong>{userEmail}</strong>.
              </Text>
              <Text className="mb-[24px] text-[16px] leading-[24px] text-gray-700">
                Click the button below to create a new password. This link will expire in 24 hours
                for security purposes.
              </Text>
            </Section>

            {/* Reset Button */}
            <Section className="mb-[32px] text-center">
              <Button
                href={resetUrl}
                className="box-border rounded-[8px] bg-blue-600 px-[32px] py-[16px] text-[16px] font-semibold text-white no-underline hover:bg-blue-700"
              >
                Reset Password
              </Button>
            </Section>

            {/* Security Notice */}
            <Section className="mb-[32px] rounded-[8px] bg-gray-50 p-[24px]">
              <Text className="m-0 mb-[12px] text-[14px] leading-[20px] text-gray-600">
                <strong>Security Notice:</strong>
              </Text>
              <Text className="m-0 text-[14px] leading-[20px] text-gray-600">
                If you didn't request this password reset, please ignore this email. Your password
                will remain unchanged. For additional security, consider enabling two-factor
                authentication on your account.
              </Text>
            </Section>

            {/* Alternative Link */}
            <Section className="mb-[32px]">
              <Text className="mb-[8px] text-[14px] leading-[20px] text-gray-600">
                If the button doesn't work, copy and paste this link into your browser:
              </Text>
              <Text className="m-0 text-[14px] break-all text-blue-600">{resetUrl}</Text>
            </Section>

            <Hr className="my-[32px] border-gray-200" />

            {/* Footer */}
            <Section>
              <Text className="m-0 mb-[8px] text-center text-[12px] leading-[16px] text-gray-500">
                This email was sent to {userEmail}
              </Text>
              <Text className="m-0 mb-[8px] text-center text-[12px] leading-[16px] text-gray-500">
                © {currentYear} acerto.app. All rights reserved.
              </Text>
              <Text className="m-0 text-center text-[12px] leading-[16px] text-gray-500">
                Cascavel, Ceará 62850-000
              </Text>
            </Section>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  )
}
