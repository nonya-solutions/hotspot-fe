import { useQuery } from "@tanstack/react-query"
import { PhoneIcon } from "@phosphor-icons/react"
import { agentApi, agentKeys } from "../../api/agent"
import ChangePasswordForm from "../../components/ChangePasswordForm"
import PhotoSetting from "../../components/PhotoSetting"
import { AppPermissions } from "../../components/PermissionPrompt"

const AgentAccount = () => {
    const me = useQuery({ queryKey: agentKeys.me, queryFn: agentApi.me, staleTime: 5 * 60_000 })
    const d = me.data

    return (
        <div className="flex flex-col gap-6 max-w-xl">
            <div>
                <h3 className="text-xl font-semibold tracking-tight">Account</h3>
                <p className="text-sm text-text/45">Your details and password.</p>
            </div>

            <section className="bg-pale rounded-xl p-5 flex justify-center">
                <PhotoSetting />
            </section>

            <section className="bg-pale rounded-xl p-5 divide-y divide-text/5">
                {[
                    ["Name", d?.name],
                    ["Email", d?.email],
                    ["Phone", d?.phone],
                    ["Role", d?.role],
                    ["Business", d?.business],
                ].map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-4 py-2.5 text-sm">
                        <span className="text-text/50">{k}</span>
                        <span className="text-right truncate">{v || "—"}</span>
                    </div>
                ))}
                {d?.supportPhone && (
                    <a href={`tel:${d.supportPhone}`} className="flex items-center gap-2 pt-3 text-sm text-primary">
                        <PhoneIcon size={16} /> Call the owner: {d.supportPhone}
                    </a>
                )}
            </section>

            <section className="bg-pale rounded-xl p-5 flex flex-col gap-4">
                <h3 className="font-semibold">Change password</h3>
                <ChangePasswordForm />
            </section>

            <AppPermissions kinds={["notifications"]} />

            <p className="text-xs text-text/45">To change your name, email or phone, ask the owner of the business.</p>
        </div>
    )
}

export default AgentAccount
