import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Section,
  Tailwind,
  Text,
} from '@react-email/components'

interface VerifyEmailProps {
  verifyUrl: string
  userName: string
}

export function VerifyEmail(props: VerifyEmailProps) {
  const { userName, verifyUrl } = props

  const currentYear = new Date().getFullYear()

  return (
    <Html lang="en" dir="ltr">
      <Head />
      <Preview>Please verify your email address to complete your registration</Preview>
      <Tailwind>
        <Body className="bg-gray-100 py-[40px] font-sans">
          <Container className="mx-auto w-[600px] rounded-[8px] bg-white px-[32px] py-[40px]">
            <Section>
              <Heading className="mb-[32px] text-center text-[32px] font-bold text-gray-900">
                Verify Your Email Address
              </Heading>

              <Text className="mb-[24px] text-[16px] text-gray-700">Hi there!</Text>

              <Text className="mb-[24px] text-[16px] text-gray-700">
                Thanks {userName} for signing up! To complete your registration and start using your
                account, please verify your email address by clicking the button below.
              </Text>

              <Section className="mb-[32px] text-center">
                <Button
                  href={verifyUrl}
                  className="box-border rounded-[8px] bg-blue-600 px-[32px] py-[12px] text-[16px] font-semibold text-white no-underline"
                >
                  Verify Email Address
                </Button>
              </Section>

              <Text className="mb-[24px] text-[14px] text-gray-600">
                If the button doesn't work, you can copy and paste this link into your browser:
              </Text>

              <Text className="mb-[32px] text-[14px] break-all text-blue-600">{verifyUrl}</Text>

              <Text className="mb-[8px] text-[14px] text-gray-600">
                This verification link will expire in 24 hours for security reasons.
              </Text>

              <Text className="text-[14px] text-gray-600">
                If you didn't create an account, you can safely ignore this email.
              </Text>
            </Section>

            <Section className="mt-[40px] border-t border-gray-200 pt-[24px]">
              <Text className="m-0 text-center text-[12px] text-gray-500">
                © {currentYear} acerto.app. All rights reserved.
              </Text>
              <Text className="m-0 text-center text-[12px] text-gray-500">
                Cascavel, CE 62850-000
              </Text>
            </Section>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  )
}
