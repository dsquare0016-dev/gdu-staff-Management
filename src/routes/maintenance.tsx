import { createFileRoute, Link } from "@tanstack/react-router";
import { Wrench, ArrowRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/maintenance")({ component: MaintenancePage });

function MaintenancePage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-6 gradient-navy text-navy-foreground">
      <Card className="max-w-lg p-10 text-center bg-card text-foreground">
        <div className="size-20 rounded-2xl gradient-gold text-navy flex items-center justify-center mx-auto">
          <Wrench className="size-10" />
        </div>
        <h1 className="text-3xl font-bold font-display mt-6">Scheduled maintenance</h1>
        <p className="text-muted-foreground mt-3">
          The GDU Staff Portal is currently undergoing scheduled maintenance. Please check back
          shortly. Critical operations will resume by 02:00 WAT.
        </p>
        <div className="mt-6 flex justify-center">
          <Button asChild className="bg-navy text-navy-foreground">
            <Link to="/">
              Admin bypass <ArrowRight className="size-4 ml-2" />
            </Link>
          </Button>
        </div>
      </Card>
    </div>
  );
}
